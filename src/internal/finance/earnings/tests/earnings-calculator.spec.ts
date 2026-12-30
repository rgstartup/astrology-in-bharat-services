import { describe, expect, it } from 'vitest';
import {
  EarningCalculationMethod,
  EarningCategory,
  EarningRecipientType,
  EarningSubjectType,
  EarningType,
} from '@/core/enums';
import { EarningEventType } from '../enum';
import { calculateSettlement } from '../earnings-calculator';
import type { ResolvedEarningPolicySnapshot } from '../settlement.types';

function makePolicy(
  rules: ResolvedEarningPolicySnapshot['rules'],
): ResolvedEarningPolicySnapshot {
  return {
    policyId: 10,
    policyCode: 'GLOBAL_REALTIME_CONSULTATION_V1',
    policyName: 'Global Realtime Consultation Policy v1',
    policyVersion: 1,
    category: EarningCategory.CONSULTATION,
    type: EarningType.REALTIME_CONSULTATION,
    currency: 'INR',
    assignmentId: 1,
    subjectType: EarningSubjectType.GLOBAL,
    subjectId: null,
    priority: 0,
    effectiveFrom: new Date('2025-01-01T00:00:00Z'),
    effectiveUntil: null,
    rules,
  };
}

describe('calculateSettlement (pure)', () => {
  const occurredAt = new Date('2026-06-01T12:00:00Z');

  it('splits global per-minute platform fee with zero GST when no tax rule exists', () => {
    const policy = makePolicy([
      {
        ruleId: 101,
        code: 'GLOBAL_PLATFORM_PER_MIN_V1',
        name: 'Platform INR 2/min',
        recipientType: EarningRecipientType.PLATFORM,
        calculationMethod: EarningCalculationMethod.PER_UNIT,
        value: 2,
        currency: 'INR',
        tierBasis: null,
        version: 1,
        tiers: null,
        allocations: [],
      },
    ]);

    const result = calculateSettlement(
      {
        eventType: EarningEventType.CALL,
        category: EarningCategory.CONSULTATION,
        earningType: EarningType.REALTIME_CONSULTATION,
        grossAmount: 240,
        currency: 'INR',
        durationSeconds: 600,
        durationMinutes: 10,
        providerProfileId: 42,
        clientProfileId: 7,
        occurredAt,
      },
      policy,
    );

    expect(result.grossAmount).toBe(240);
    expect(result.platformEarning).toBe(20);
    expect(result.gstOnPlatformFee).toBe(0);
    expect(result.providerEarning).toBe(220);
    expect(result.sellerAgentEarning).toBe(0);
    expect(result.buyerAgentEarning).toBe(0);
    expect(result.reconciledTotal).toBe(240);
    expect(result.allocations).toHaveLength(2);
    expect(result.allocations.reduce((s, a) => s + a.amount, 0)).toBe(240);
  });

  it('computes optional tax_authority rule on platform fee without double-counting', () => {
    const policy = makePolicy([
      {
        ruleId: 101,
        code: 'PLATFORM_PCT',
        name: 'Platform 10%',
        recipientType: EarningRecipientType.PLATFORM,
        calculationMethod: EarningCalculationMethod.PERCENTAGE,
        value: 10,
        currency: 'INR',
        tierBasis: null,
        version: 1,
        tiers: null,
        allocations: [],
      },
      {
        ruleId: 102,
        code: 'GST_ON_PLATFORM',
        name: 'GST 18%',
        recipientType: EarningRecipientType.TAX_AUTHORITY,
        calculationMethod: EarningCalculationMethod.PERCENTAGE,
        value: 18,
        currency: 'INR',
        tierBasis: null,
        version: 1,
        tiers: null,
        allocations: [],
      },
    ]);

    const result = calculateSettlement(
      {
        eventType: EarningEventType.CHAT,
        category: EarningCategory.CONSULTATION,
        earningType: EarningType.REALTIME_CONSULTATION,
        grossAmount: 100,
        currency: 'INR',
        durationMinutes: 5,
        providerProfileId: 42,
        occurredAt,
      },
      policy,
    );

    expect(result.platformEarning).toBe(10);
    expect(result.gstOnPlatformFee).toBe(1.8);
    expect(result.providerEarning).toBe(88.2);
    expect(result.reconciledTotal).toBe(100);
  });

  it('applies inclusive tier boundary slabs correctly', () => {
    const policy = makePolicy([
      {
        ruleId: 201,
        code: 'TIERED_PLATFORM',
        name: 'Tiered platform cut',
        recipientType: EarningRecipientType.PLATFORM,
        calculationMethod: EarningCalculationMethod.PERCENTAGE,
        value: 15,
        currency: 'INR',
        tierBasis: 'transaction_amount',
        version: 1,
        tiers: [
          { min: 0, max: 100, value: 20 },
          { min: 100.01, max: 500, value: 10 },
          { min: 500.01, max: null, value: 5 },
        ],
        allocations: [],
      },
    ]);

    const low = calculateSettlement(
      {
        eventType: EarningEventType.CALL,
        category: EarningCategory.CONSULTATION,
        earningType: EarningType.REALTIME_CONSULTATION,
        grossAmount: 100,
        currency: 'INR',
        providerProfileId: 1,
        occurredAt,
      },
      policy,
    );
    expect(low.platformEarning).toBe(20);
    expect(low.providerEarning).toBe(80);

    const high = calculateSettlement(
      {
        eventType: EarningEventType.CALL,
        category: EarningCategory.CONSULTATION,
        earningType: EarningType.REALTIME_CONSULTATION,
        grossAmount: 1000,
        currency: 'INR',
        providerProfileId: 1,
        occurredAt,
      },
      policy,
    );
    expect(high.platformEarning).toBe(50);
    expect(high.providerEarning).toBe(950);
  });

  it('caps deductions at grossAmount so provider earning never goes negative', () => {
    const policy = makePolicy([
      {
        ruleId: 301,
        code: 'FIXED_FEE',
        name: 'Fixed 50',
        recipientType: EarningRecipientType.PLATFORM,
        calculationMethod: EarningCalculationMethod.FIXED_AMOUNT,
        value: 50,
        currency: 'INR',
        tierBasis: null,
        version: 1,
        tiers: null,
        allocations: [],
      },
    ]);

    const result = calculateSettlement(
      {
        eventType: EarningEventType.CHAT,
        category: EarningCategory.CONSULTATION,
        earningType: EarningType.REALTIME_CONSULTATION,
        grossAmount: 30,
        currency: 'INR',
        providerProfileId: 1,
        occurredAt,
      },
      policy,
    );

    expect(result.platformEarning).toBe(30);
    expect(result.providerEarning).toBe(0);
    expect(result.reconciledTotal).toBe(30);
  });
});
