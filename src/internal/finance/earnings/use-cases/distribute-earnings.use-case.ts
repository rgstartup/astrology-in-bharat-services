import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb, DrizzleTx } from '@/core/drizzledb/drizzle.types';
import {
  earningAllocations,
  earningEvents,
  earningSplits,
} from '@/core/drizzledb/schema';
import { EarningAllocationStatus } from '@/core/enums';
import { EarningEventType } from '../enum';
import { CalculateEarningsInput } from '../dto/calculate-earnings.dto';
import { EarningPolicyResolver } from '../earning-policy.resolver';
import { calculateSettlement } from '../earnings-calculator';
import { mapEventTypeToCategoryAndType } from './calculate-earnings.use-case';
import {
  type EarningSplitDomain,
  toEarningSplitDomain,
} from '../earnings.mapper';
import type { CanonicalSettlementResult } from '../settlement.types';

export interface DistributeEarningsInput extends CalculateEarningsInput {
  referenceId: string;
  currency?: string;
  durationSeconds?: number;
  occurredAt?: Date;
}

export interface DistributeEarningsResult {
  split: EarningSplitDomain;
  result: CanonicalSettlementResult;
  created: boolean;
}

function toPaise(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100);
}

/**
 * Canonical settlement writer for `finance.earning_splits`.
 *
 * Inside the caller's Drizzle transaction:
 * 1. Short-circuits idempotently if `(reference_type, reference_id)` exists.
 * 2. Resolves the active, versioned policy at `occurredAt` via `EarningPolicyResolver`.
 * 3. Runs pure `calculateSettlement` to produce `CanonicalSettlementResult`.
 * 4. Persists `earning_events` + `earning_splits` (unique ref) + `earning_allocations`
 *    (linked via `earning_split_id`) and checks allocation reconciliation.
 *
 * Does NOT call the deprecated `LedgerQueueService`.
 */
@Injectable()
export class DistributeEarningsUseCase {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly policyResolver: EarningPolicyResolver,
  ) {}

  async execute(
    input: DistributeEarningsInput,
    tx?: DrizzleTx,
  ): Promise<EarningSplitDomain> {
    const { split } = await this.settle(input, tx);
    return split;
  }

  async settle(
    input: DistributeEarningsInput,
    tx?: DrizzleTx,
  ): Promise<DistributeEarningsResult> {
    const executor = tx ?? this.db;
    const referenceType = input.eventType as EarningEventType;

    // 1. Idempotency fast-path: reuse canonical split if already settled.
    const [existing] = await executor
      .select()
      .from(earningSplits)
      .where(
        and(
          eq(earningSplits.reference_type, referenceType),
          eq(earningSplits.reference_id, input.referenceId),
        ),
      )
      .limit(1);

    if (existing) {
      const domain = toEarningSplitDomain(existing);
      return {
        split: domain,
        result: existing.settlement_result ?? {
          grossAmount: domain.gross_amount,
          currency: domain.currency,
          policyId: domain.policy_id ?? 0,
          policyCode: '',
          policyVersion: domain.policy_version ?? 0,
          matchedRuleIds: [],
          platformEarning: domain.platform_earning,
          gstOnPlatformFee: domain.gst_on_platform_fee,
          providerEarning: domain.provider_earning,
          sellerAgentEarning: domain.seller_agent_earning,
          buyerAgentEarning: domain.buyer_agent_earning,
          allocations: [],
          reconciledTotal: domain.gross_amount,
          occurredAt: domain.created_at.toISOString(),
        },
        created: false,
      };
    }

    const currency = input.currency ?? 'INR';
    const occurredAt = input.occurredAt ?? new Date();
    const { category, type } = mapEventTypeToCategoryAndType(referenceType);

    // 2. Resolve immutable policy snapshot at occurredAt (completion time).
    const policy = await this.policyResolver.resolve(
      {
        category,
        type,
        currency,
        providerProfileId: input.providerProfileId ?? null,
        occurredAt,
      },
      executor,
    );

    // 3. Pure, side-effect-free split calculation.
    const result = calculateSettlement(
      {
        eventType: referenceType,
        category,
        earningType: type,
        grossAmount: Number(input.grossAmount) || 0,
        currency,
        durationSeconds: input.durationSeconds,
        durationMinutes: input.durationMinutes,
        providerProfileId: input.providerProfileId ?? null,
        clientProfileId: input.clientProfileId ?? null,
        occurredAt,
      },
      policy,
    );

    // 4. Persist earning_events (unique event_ref).
    const eventRef = `${referenceType}:${input.referenceId}`;
    await executor
      .insert(earningEvents)
      .values({
        event_ref: eventRef,
        source_type: type,
        source_id: input.referenceId,
        gross_amount: result.grossAmount.toFixed(2),
        currency,
        context_payload: {
          providerProfileId: input.providerProfileId ?? null,
          clientProfileId: input.clientProfileId ?? null,
          durationSeconds: input.durationSeconds ?? null,
          durationMinutes: input.durationMinutes ?? null,
          policyCode: result.policyCode,
          policyVersion: result.policyVersion,
        },
        occurred_at: occurredAt,
      })
      .onConflictDoNothing({ target: earningEvents.event_ref });

    const [eventRow] = await executor
      .select()
      .from(earningEvents)
      .where(eq(earningEvents.event_ref, eventRef))
      .limit(1);

    // 5. Persist canonical earning_splits (unique reference_type + reference_id).
    const [insertedSplit] = await executor
      .insert(earningSplits)
      .values({
        reference_id: input.referenceId,
        reference_type: referenceType,
        currency,
        gross_amount: result.grossAmount.toFixed(2),
        platform_earning: result.platformEarning.toFixed(2),
        gst_on_platform_fee: result.gstOnPlatformFee.toFixed(2),
        provider_earning: result.providerEarning.toFixed(2),
        seller_agent_earning: result.sellerAgentEarning.toFixed(2),
        buyer_agent_earning: result.buyerAgentEarning.toFixed(2),
        client_profile_id: input.clientProfileId ?? null,
        provider_profile_id: input.providerProfileId ?? null,
        seller_agent_profile_id: null,
        buyer_agent_profile_id: null,
        policy_id: result.policyId,
        policy_version: result.policyVersion,
        settlement_result: result,
      })
      .onConflictDoNothing({
        target: [earningSplits.reference_type, earningSplits.reference_id],
      })
      .returning();

    if (!insertedSplit) {
      const [concurrentSplit] = await executor
        .select()
        .from(earningSplits)
        .where(
          and(
            eq(earningSplits.reference_type, referenceType),
            eq(earningSplits.reference_id, input.referenceId),
          ),
        )
        .limit(1);

      const domain = toEarningSplitDomain(concurrentSplit);
      return {
        split: domain,
        result: concurrentSplit.settlement_result ?? result,
        created: false,
      };
    }

    // 6. Persist rule-level earning_allocations linked directly to earning_split_id.
    if (result.allocations.length > 0 && eventRow) {
      const allocPaise = result.allocations.reduce(
        (sum, a) => sum + toPaise(a.amount),
        0,
      );
      if (allocPaise !== toPaise(result.grossAmount)) {
        throw new Error(
          `Allocation reconciliation failed for split ${insertedSplit.id}: allocations=${(allocPaise / 100).toFixed(2)} !== gross=${result.grossAmount.toFixed(2)}`,
        );
      }

      await executor.insert(earningAllocations).values(
        result.allocations.map((alloc) => ({
          earning_split_id: insertedSplit.id,
          earning_event_id: eventRow.id,
          earning_policy_id: result.policyId,
          earning_policy_rule_id: alloc.ruleId,
          recipient_type: alloc.recipientType,
          recipient_id: alloc.recipientId,
          base_amount: alloc.baseAmount.toFixed(2),
          calculation_method: alloc.calculationMethod,
          applied_rate:
            alloc.appliedRate !== null ? String(alloc.appliedRate) : null,
          amount: alloc.amount.toFixed(2),
          currency: alloc.currency,
          status: EarningAllocationStatus.SETTLED,
          settled_at: occurredAt,
        })),
      );
    }

    return {
      split: toEarningSplitDomain(insertedSplit),
      result,
      created: true,
    };
  }
}
