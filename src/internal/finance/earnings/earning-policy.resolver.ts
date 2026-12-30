import {
  Inject,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { and, desc, eq, gte, inArray, isNull, lte, or } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb, DrizzleTx } from '@/core/drizzledb/drizzle.types';
import {
  earningPolicies,
  earningPolicyAssignments,
  earningPolicyRuleAllocations,
  earningPolicyRules,
  earningPolicyRuleTiers,
} from '@/core/drizzledb/schema';
import {
  EarningCategory,
  EarningRuleStatus,
  EarningSubjectType,
  EarningType,
} from '@/core/enums';
import type {
  ResolvedEarningPolicySnapshot,
  ResolvedPolicyRule,
  ResolvedRuleAllocation,
} from './settlement.types';

export interface ResolveEarningPolicyInput {
  category: EarningCategory;
  type: EarningType;
  currency: string;
  providerProfileId?: number | null;
  occurredAt: Date;
}

type DbExecutor = Pick<DrizzleDb, 'select'> | DrizzleTx;

const SUBJECT_SPECIFICITY_RANK: Record<EarningSubjectType, number> = {
  [EarningSubjectType.EXPERT]: 4,
  [EarningSubjectType.MERCHANT]: 4,
  [EarningSubjectType.PRODUCT]: 3,
  [EarningSubjectType.PARTNER_AGENT]: 3,
  [EarningSubjectType.CATEGORY]: 2,
  [EarningSubjectType.GLOBAL]: 1,
};

/**
 * Read-only resolver that selects the winning active, versioned earning policy
 * effective at `occurredAt` and returns an immutable snapshot of its active
 * rules, tier slabs, and rule allocations.
 *
 * Does not mutate wallets, post ledger entries, or calculate duration.
 */
@Injectable()
export class EarningPolicyResolver {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async resolve(
    input: ResolveEarningPolicyInput,
    tx?: DbExecutor,
  ): Promise<ResolvedEarningPolicySnapshot> {
    const executor = tx ?? this.db;
    const { category, type, currency, providerProfileId, occurredAt } = input;

    const subjectConditions = [
      and(
        eq(earningPolicyAssignments.subject_type, EarningSubjectType.GLOBAL),
        isNull(earningPolicyAssignments.subject_id),
      ),
      eq(earningPolicyAssignments.subject_type, EarningSubjectType.CATEGORY),
    ];

    if (providerProfileId !== null && providerProfileId !== undefined) {
      subjectConditions.push(
        and(
          eq(earningPolicyAssignments.subject_type, EarningSubjectType.EXPERT),
          eq(earningPolicyAssignments.subject_id, providerProfileId),
        ),
      );
    }

    const candidates = await executor
      .select({
        assignmentId: earningPolicyAssignments.id,
        subjectType: earningPolicyAssignments.subject_type,
        subjectId: earningPolicyAssignments.subject_id,
        priority: earningPolicyAssignments.priority,
        assignmentEffectiveFrom: earningPolicyAssignments.effective_from,
        assignmentEffectiveUntil: earningPolicyAssignments.effective_until,
        policyId: earningPolicies.id,
        policyCode: earningPolicies.code,
        policyName: earningPolicies.name,
        policyVersion: earningPolicies.version,
        category: earningPolicies.category,
        type: earningPolicies.type,
        currency: earningPolicies.currency,
        effectiveFrom: earningPolicies.effective_from,
        effectiveUntil: earningPolicies.effective_until,
      })
      .from(earningPolicyAssignments)
      .innerJoin(
        earningPolicies,
        eq(earningPolicyAssignments.earning_policy_id, earningPolicies.id),
      )
      .where(
        and(
          eq(earningPolicies.status, EarningRuleStatus.ACTIVE),
          eq(earningPolicies.category, category),
          eq(earningPolicies.type, type),
          eq(earningPolicies.currency, currency),
          lte(earningPolicies.effective_from, occurredAt),
          or(
            isNull(earningPolicies.effective_until),
            gte(earningPolicies.effective_until, occurredAt),
          ),
          lte(earningPolicyAssignments.effective_from, occurredAt),
          or(
            isNull(earningPolicyAssignments.effective_until),
            gte(earningPolicyAssignments.effective_until, occurredAt),
          ),
          or(...subjectConditions),
        ),
      )
      .orderBy(
        desc(earningPolicyAssignments.priority),
        desc(earningPolicies.version),
        desc(earningPolicyAssignments.effective_from),
        desc(earningPolicies.id),
      );

    if (candidates.length === 0) {
      throw new UnprocessableEntityException(
        `No active earning policy found for category=${category}, type=${type}, currency=${currency}, providerProfileId=${providerProfileId ?? 'none'} at ${occurredAt.toISOString()}`,
      );
    }

    // Precedence: specificity -> priority -> version -> assignment effective_from -> policyId
    const ranked = [...candidates].sort((a, b) => {
      const specDiff =
        SUBJECT_SPECIFICITY_RANK[b.subjectType] -
        SUBJECT_SPECIFICITY_RANK[a.subjectType];
      if (specDiff !== 0) return specDiff;
      if (b.priority !== a.priority) return b.priority - a.priority;
      if (b.policyVersion !== a.policyVersion) {
        return b.policyVersion - a.policyVersion;
      }
      const fromDiff =
        b.assignmentEffectiveFrom.getTime() -
        a.assignmentEffectiveFrom.getTime();
      if (fromDiff !== 0) return fromDiff;
      return b.policyId - a.policyId;
    });

    const winner = ranked[0];

    const ruleRows = await executor
      .select()
      .from(earningPolicyRules)
      .where(
        and(
          eq(earningPolicyRules.earning_policy_id, winner.policyId),
          eq(earningPolicyRules.status, EarningRuleStatus.ACTIVE),
        ),
      );

    const ruleIds = ruleRows.map((r) => r.id);

    const [tierRows, allocationRows] =
      ruleIds.length > 0
        ? await Promise.all([
            executor
              .select()
              .from(earningPolicyRuleTiers)
              .where(
                inArray(earningPolicyRuleTiers.earning_policy_rule_id, ruleIds),
              ),
            executor
              .select()
              .from(earningPolicyRuleAllocations)
              .where(inArray(earningPolicyRuleAllocations.rule_id, ruleIds)),
          ])
        : [[], []];

    const tiersByRuleId = new Map(
      tierRows.map((t) => [t.earning_policy_rule_id, t.tiers]),
    );
    const allocationsByRuleId = new Map<number, ResolvedRuleAllocation[]>();
    for (const alloc of allocationRows) {
      const list = allocationsByRuleId.get(alloc.rule_id) ?? [];
      list.push({
        id: alloc.id,
        recipientType: alloc.recipient_type,
        allocationMethod: alloc.allocation_method,
        allocationValue: Number(alloc.allocation_value),
        priority: alloc.priority,
      });
      allocationsByRuleId.set(alloc.rule_id, list);
    }

    const rules: ResolvedPolicyRule[] = ruleRows.map((r) => ({
      ruleId: r.id,
      code: r.code,
      name: r.name,
      recipientType: r.recipient_type,
      calculationMethod: r.calculation_method,
      value: r.value !== null ? Number(r.value) : null,
      currency: r.currency ?? winner.currency,
      tierBasis: r.tier_basis,
      version: r.version,
      tiers: tiersByRuleId.get(r.id) ?? null,
      allocations: (allocationsByRuleId.get(r.id) ?? []).sort(
        (a, b) => b.priority - a.priority,
      ),
    }));

    return {
      policyId: winner.policyId,
      policyCode: winner.policyCode,
      policyName: winner.policyName,
      policyVersion: winner.policyVersion,
      category: winner.category,
      type: winner.type,
      currency: winner.currency,
      assignmentId: winner.assignmentId,
      subjectType: winner.subjectType,
      subjectId: winner.subjectId,
      priority: winner.priority,
      effectiveFrom: winner.effectiveFrom,
      effectiveUntil: winner.effectiveUntil,
      rules,
    };
  }
}
