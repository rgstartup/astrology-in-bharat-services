import {
  EarningCalculationMethod,
  EarningRecipientType,
} from '@/core/enums';
import type { TierSlab } from '@/core/drizzledb/schema';
import type {
  AppliedAllocationDetail,
  CanonicalSettlementResult,
  ResolvedEarningPolicySnapshot,
  ResolvedPolicyRule,
  SettlementCalculationInput,
} from './settlement.types';

function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100);
}

function fromPaise(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

function resolveEffectiveRate(
  rule: ResolvedPolicyRule,
  tierBasisValue: number,
): number {
  if (rule.tiers && rule.tiers.length > 0) {
    const slab = findMatchingTier(rule.tiers, tierBasisValue);
    if (slab) return Number(slab.value);
  }
  return Number(rule.value ?? 0);
}

function findMatchingTier(
  tiers: TierSlab[],
  amount: number,
): TierSlab | undefined {
  return tiers.find(
    (t) => amount >= Number(t.min) && (t.max === null || amount <= Number(t.max)),
  );
}

function computeRuleAmountPaise(
  method: EarningCalculationMethod,
  rate: number,
  grossPaise: number,
  durationMinutes: number,
): number {
  switch (method) {
    case EarningCalculationMethod.PERCENTAGE:
      return Math.round((grossPaise * rate) / 100);
    case EarningCalculationMethod.PER_UNIT:
      return toPaise(rate * durationMinutes);
    case EarningCalculationMethod.FIXED_AMOUNT:
    default:
      return toPaise(rate);
  }
}

/**
 * Pure, side-effect-free earnings split calculator.
 *
 * All arithmetic runs in integer paise. Deduction rules (platform, optional
 * tax_authority) are computed first and capped at `grossAmount`. Any residual
 * (including ±1 paisa rounding adjustment) goes to the provider leg so the
 * reconciliation invariant always holds:
 *   sum(allocations.amount) === grossAmount
 */
export function calculateSettlement(
  input: SettlementCalculationInput,
  policy: ResolvedEarningPolicySnapshot,
): CanonicalSettlementResult {
  const grossPaise = Math.max(0, toPaise(input.grossAmount));
  const durationMinutes =
    input.durationMinutes !== undefined
      ? Math.max(0, input.durationMinutes)
      : input.durationSeconds !== undefined
        ? Math.max(0, input.durationSeconds / 60)
        : 0;

  let remainingPaise = grossPaise;
  let platformPaise = 0;
  let gstPaise = 0;
  let sellerAgentPaise = 0;
  let buyerAgentPaise = 0;

  const matchedRuleIds: number[] = [];
  const allocations: AppliedAllocationDetail[] = [];

  // Process platform rules first, then optional tax_authority rules, so any
  // tax rule can safely use platform_earning as its base without double-counting.
  const orderedRules = [...policy.rules].sort((a, b) => {
    const rank = (rt: EarningRecipientType) => {
      if (rt === EarningRecipientType.PLATFORM) return 0;
      if (rt === EarningRecipientType.TAX_AUTHORITY) return 1;
      return 2;
    };
    return rank(a.recipientType) - rank(b.recipientType) || a.ruleId - b.ruleId;
  });

  // Track a provider rule id if explicitly configured so the residual
  // allocation references a real rule FK in `earning_allocations`.
  let providerRule: ResolvedPolicyRule | null = null;

  for (const rule of orderedRules) {
    if (
      rule.recipientType === EarningRecipientType.PROVIDER_EXPERT ||
      rule.recipientType === EarningRecipientType.PROVIDER_MERCHANT
    ) {
      providerRule = rule;
      continue;
    }

    // Agent referrals are out of scope for now; skip partner rules cleanly.
    if (
      rule.recipientType === EarningRecipientType.PARTNER_SELLER_AGENT ||
      rule.recipientType === EarningRecipientType.PARTNER_BUYER_AGENT ||
      rule.recipientType === EarningRecipientType.PARTNER_PARENT_AGENT
    ) {
      continue;
    }

    const basePaise =
      rule.recipientType === EarningRecipientType.TAX_AUTHORITY
        ? platformPaise
        : grossPaise;
    const rate = resolveEffectiveRate(rule, fromPaise(basePaise));
    const rawPaise = computeRuleAmountPaise(
      rule.calculationMethod,
      rate,
      basePaise,
      durationMinutes,
    );
    const appliedPaise = Math.max(0, Math.min(rawPaise, remainingPaise));

    remainingPaise -= appliedPaise;
    matchedRuleIds.push(rule.ruleId);

    if (rule.recipientType === EarningRecipientType.PLATFORM) {
      platformPaise += appliedPaise;
    } else if (rule.recipientType === EarningRecipientType.TAX_AUTHORITY) {
      gstPaise += appliedPaise;
    }

    allocations.push({
      ruleId: rule.ruleId,
      ruleCode: rule.code,
      recipientType: rule.recipientType,
      recipientId: null,
      baseAmount: fromPaise(basePaise),
      calculationMethod: rule.calculationMethod,
      appliedRate: rate,
      amount: fromPaise(appliedPaise),
      currency: policy.currency,
    });
  }

  const providerPaise = Math.max(0, remainingPaise);

  if (providerPaise > 0) {
    // Use explicit provider rule if present; otherwise anchor to the first
    // matched rule so `earning_allocations.earning_policy_rule_id` is always valid.
    const anchorRule = providerRule ?? orderedRules[0];
    if (anchorRule) {
      if (!matchedRuleIds.includes(anchorRule.ruleId)) {
        matchedRuleIds.push(anchorRule.ruleId);
      }
      allocations.push({
        ruleId: anchorRule.ruleId,
        ruleCode: anchorRule.code,
        recipientType:
          providerRule?.recipientType ?? EarningRecipientType.PROVIDER_EXPERT,
        recipientId: input.providerProfileId ?? null,
        baseAmount: fromPaise(grossPaise),
        calculationMethod:
          providerRule?.calculationMethod ?? EarningCalculationMethod.PERCENTAGE,
        appliedRate:
          grossPaise > 0
            ? Number(((providerPaise / grossPaise) * 100).toFixed(4))
            : 0,
        amount: fromPaise(providerPaise),
        currency: policy.currency,
      });
    }
  }

  const reconciledPaise =
    platformPaise +
    gstPaise +
    providerPaise +
    sellerAgentPaise +
    buyerAgentPaise;

  if (reconciledPaise !== grossPaise) {
    throw new Error(
      `Settlement invariant violated: reconciled=${fromPaise(reconciledPaise)} !== gross=${fromPaise(grossPaise)}`,
    );
  }

  const allocationsPaise = allocations.reduce(
    (sum, a) => sum + toPaise(a.amount),
    0,
  );
  if (allocations.length > 0 && allocationsPaise !== grossPaise) {
    throw new Error(
      `Allocation reconciliation violated: allocationsSum=${fromPaise(allocationsPaise)} !== gross=${fromPaise(grossPaise)}`,
    );
  }

  return {
    grossAmount: fromPaise(grossPaise),
    currency: policy.currency,
    policyId: policy.policyId,
    policyCode: policy.policyCode,
    policyVersion: policy.policyVersion,
    matchedRuleIds,
    platformEarning: fromPaise(platformPaise),
    gstOnPlatformFee: fromPaise(gstPaise),
    providerEarning: fromPaise(providerPaise),
    sellerAgentEarning: fromPaise(sellerAgentPaise),
    buyerAgentEarning: fromPaise(buyerAgentPaise),
    allocations,
    reconciledTotal: fromPaise(reconciledPaise),
    occurredAt: input.occurredAt.toISOString(),
  };
}
