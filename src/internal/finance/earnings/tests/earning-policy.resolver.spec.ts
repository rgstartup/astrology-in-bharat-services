import { UnprocessableEntityException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import {
  EarningCalculationMethod,
  EarningCategory,
  EarningRecipientType,
  EarningRuleStatus,
  EarningSubjectType,
  EarningType,
} from '@/core/enums';
import { EarningPolicyResolver } from '../earning-policy.resolver';

function mockSelectSequence(results: any[]) {
  let idx = 0;
  return vi.fn().mockImplementation(() => {
    const result = results[idx++] ?? [];
    const chain: any = {
      from: vi.fn().mockReturnThis(),
      innerJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockResolvedValue(result),
      then: (resolve: any) => Promise.resolve(result).then(resolve),
    };
    return chain;
  });
}

describe('EarningPolicyResolver', () => {
  const occurredAt = new Date('2026-06-01T12:00:00Z');

  it('throws UnprocessableEntityException when no active policy matches', async () => {
    const db = { select: mockSelectSequence([[]]) } as any;
    const resolver = new EarningPolicyResolver(db);

    await expect(
      resolver.resolve({
        category: EarningCategory.CONSULTATION,
        type: EarningType.REALTIME_CONSULTATION,
        currency: 'INR',
        providerProfileId: 10,
        occurredAt,
      }),
    ).rejects.toThrow(UnprocessableEntityException);
  });

  it('prefers expert-specific assignment over global even if global has higher priority', async () => {
    const candidates = [
      {
        assignmentId: 1,
        subjectType: EarningSubjectType.GLOBAL,
        subjectId: null,
        priority: 100,
        assignmentEffectiveFrom: new Date('2025-01-01T00:00:00Z'),
        assignmentEffectiveUntil: null,
        policyId: 1,
        policyCode: 'GLOBAL_V1',
        policyName: 'Global v1',
        policyVersion: 1,
        category: EarningCategory.CONSULTATION,
        type: EarningType.REALTIME_CONSULTATION,
        currency: 'INR',
        effectiveFrom: new Date('2025-01-01T00:00:00Z'),
        effectiveUntil: null,
      },
      {
        assignmentId: 2,
        subjectType: EarningSubjectType.EXPERT,
        subjectId: 42,
        priority: 1,
        assignmentEffectiveFrom: new Date('2026-01-01T00:00:00Z'),
        assignmentEffectiveUntil: null,
        policyId: 2,
        policyCode: 'EXPERT_42_V1',
        policyName: 'Expert 42 Override',
        policyVersion: 1,
        category: EarningCategory.CONSULTATION,
        type: EarningType.REALTIME_CONSULTATION,
        currency: 'INR',
        effectiveFrom: new Date('2026-01-01T00:00:00Z'),
        effectiveUntil: null,
      },
    ];

    const rules = [
      {
        id: 20,
        earning_policy_id: 2,
        code: 'EXP_FEE',
        name: 'Expert Platform Fee',
        recipient_type: EarningRecipientType.PLATFORM,
        calculation_method: EarningCalculationMethod.PER_UNIT,
        value: '1.0000',
        currency: 'INR',
        tier_basis: null,
        status: EarningRuleStatus.ACTIVE,
        version: 1,
      },
    ];

    const db = {
      select: mockSelectSequence([candidates, rules, [], []]),
    } as any;
    const resolver = new EarningPolicyResolver(db);

    const snapshot = await resolver.resolve({
      category: EarningCategory.CONSULTATION,
      type: EarningType.REALTIME_CONSULTATION,
      currency: 'INR',
      providerProfileId: 42,
      occurredAt,
    });

    expect(snapshot.policyId).toBe(2);
    expect(snapshot.policyCode).toBe('EXPERT_42_V1');
    expect(snapshot.subjectType).toBe(EarningSubjectType.EXPERT);
    expect(snapshot.rules).toHaveLength(1);
    expect(snapshot.rules[0].value).toBe(1);
  });

  it('breaks ties by priority then policy version', async () => {
    const candidates = [
      {
        assignmentId: 1,
        subjectType: EarningSubjectType.GLOBAL,
        subjectId: null,
        priority: 10,
        assignmentEffectiveFrom: new Date('2025-01-01T00:00:00Z'),
        assignmentEffectiveUntil: null,
        policyId: 1,
        policyCode: 'GLOBAL_V1',
        policyName: 'Global v1',
        policyVersion: 1,
        category: EarningCategory.CONSULTATION,
        type: EarningType.REALTIME_CONSULTATION,
        currency: 'INR',
        effectiveFrom: new Date('2025-01-01T00:00:00Z'),
        effectiveUntil: null,
      },
      {
        assignmentId: 2,
        subjectType: EarningSubjectType.GLOBAL,
        subjectId: null,
        priority: 10,
        assignmentEffectiveFrom: new Date('2025-01-01T00:00:00Z'),
        assignmentEffectiveUntil: null,
        policyId: 2,
        policyCode: 'GLOBAL_V2',
        policyName: 'Global v2',
        policyVersion: 2,
        category: EarningCategory.CONSULTATION,
        type: EarningType.REALTIME_CONSULTATION,
        currency: 'INR',
        effectiveFrom: new Date('2026-01-01T00:00:00Z'),
        effectiveUntil: null,
      },
    ];

    const db = {
      select: mockSelectSequence([candidates, []]),
    } as any;
    const resolver = new EarningPolicyResolver(db);

    const snapshot = await resolver.resolve({
      category: EarningCategory.CONSULTATION,
      type: EarningType.REALTIME_CONSULTATION,
      currency: 'INR',
      providerProfileId: 99,
      occurredAt,
    });

    expect(snapshot.policyId).toBe(2);
    expect(snapshot.policyVersion).toBe(2);
  });
});
