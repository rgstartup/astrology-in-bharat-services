import type {
  EarningCalculationMethod,
  EarningCategory,
  EarningRecipientType,
  EarningSubjectType,
  EarningType,
} from '@/core/enums';
import type { TierSlab } from '@/core/drizzledb/schema';
import type { EarningEventType } from './enum';

export interface ResolvedRuleAllocation {
  id: number;
  recipientType: EarningRecipientType;
  allocationMethod: EarningCalculationMethod;
  allocationValue: number;
  priority: number;
}

export interface ResolvedPolicyRule {
  ruleId: number;
  code: string;
  name: string;
  recipientType: EarningRecipientType;
  calculationMethod: EarningCalculationMethod;
  value: number | null;
  currency: string;
  tierBasis: string | null;
  version: number;
  tiers: TierSlab[] | null;
  allocations: ResolvedRuleAllocation[];
}

export interface ResolvedEarningPolicySnapshot {
  policyId: number;
  policyCode: string;
  policyName: string;
  policyVersion: number;
  category: EarningCategory;
  type: EarningType;
  currency: string;
  assignmentId: number;
  subjectType: EarningSubjectType;
  subjectId: number | null;
  priority: number;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
  rules: ResolvedPolicyRule[];
}

export interface SettlementCalculationInput {
  eventType: EarningEventType;
  category: EarningCategory;
  earningType: EarningType;
  grossAmount: number;
  currency: string;
  durationSeconds?: number;
  durationMinutes?: number;
  providerProfileId?: number | null;
  clientProfileId?: number | null;
  occurredAt: Date;
}

export interface AppliedAllocationDetail {
  ruleId: number;
  ruleCode: string;
  recipientType: EarningRecipientType;
  recipientId: number | null;
  baseAmount: number;
  calculationMethod: EarningCalculationMethod;
  appliedRate: number | null;
  amount: number;
  currency: string;
}

export interface CanonicalSettlementResult {
  grossAmount: number;
  currency: string;
  policyId: number;
  policyCode: string;
  policyVersion: number;
  matchedRuleIds: number[];
  platformEarning: number;
  gstOnPlatformFee: number;
  providerEarning: number;
  sellerAgentEarning: number;
  buyerAgentEarning: number;
  allocations: AppliedAllocationDetail[];
  reconciledTotal: number;
  occurredAt: string;
}

export interface ConsultationBillingSnapshot {
  earningSplitId: number;
  policyId: number;
  policyCode: string;
  policyVersion: number;
  currency: string;
  billableSeconds: number;
  billableMinutes: number;
  ratePerMinute: number;
  grossAmount: number;
  platformEarning: number;
  gstOnPlatformFee: number;
  providerEarning: number;
  sellerAgentEarning: number;
  buyerAgentEarning: number;
  matchedRuleIds: number[];
  allocations: AppliedAllocationDetail[];
  calculatedAt: string;
}
