import { NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { CalculateEarningsUseCase } from '../use-cases/calculate-earnings.use-case';
import { DistributeEarningsUseCase } from '../use-cases/distribute-earnings.use-case';
import { GetEarningSplitsUseCase } from '../use-cases/get-earning-splits.use-case';
import { ManageEarningPoliciesUseCase } from '../use-cases/manage-earning-policies.use-case';
import { EarningEventType } from '../enum';
import {
  EarningCalculationMethod,
  EarningCategory,
  EarningRecipientType,
  EarningSubjectType,
  EarningType,
} from '@/core/enums';
import type { EarningPolicyResolver } from '../earning-policy.resolver';

const defaultPolicySnapshot = {
  policyId: 1,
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
  rules: [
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
  ],
};

describe('Finance Earnings Module', () => {
  describe('CalculateEarningsUseCase', () => {
    it('should calculate per-minute consultation fee via EarningPolicyResolver with optional GST 0', async () => {
      const mockResolver = {
        resolve: vi.fn().mockResolvedValue(defaultPolicySnapshot),
      } as unknown as EarningPolicyResolver;

      const useCase = new CalculateEarningsUseCase(mockResolver);
      const result = await useCase.execute({
        grossAmount: 200,
        durationMinutes: 10,
        eventType: EarningEventType.CALL,
      });

      expect(result.grossAmount).toBe(200);
      expect(result.platformEarning).toBe(20);
      expect(result.gstOnPlatformFee).toBe(0);
      expect(result.providerEarning).toBe(180);
      expect(result.sellerAgentEarning).toBe(0);
      expect(result.buyerAgentEarning).toBe(0);
      expect(result.policyId).toBe(1);
    });

    it('should apply percentage rule for product order event', async () => {
      const mockResolver = {
        resolve: vi.fn().mockResolvedValue({
          ...defaultPolicySnapshot,
          category: EarningCategory.COMMERCE,
          type: EarningType.PRODUCT_SALE,
          rules: [
            {
              ruleId: 201,
              code: 'COMMERCE_PCT',
              name: '10% Platform Fee',
              recipientType: EarningRecipientType.PLATFORM,
              calculationMethod: EarningCalculationMethod.PERCENTAGE,
              value: 10,
              currency: 'INR',
              tierBasis: null,
              version: 1,
              tiers: null,
              allocations: [],
            },
          ],
        }),
      } as unknown as EarningPolicyResolver;

      const useCase = new CalculateEarningsUseCase(mockResolver);
      const result = await useCase.execute({
        grossAmount: 500,
        eventType: EarningEventType.PRODUCT_ORDER,
      });

      expect(result.grossAmount).toBe(500);
      expect(result.platformEarning).toBe(50);
      expect(result.providerEarning).toBe(450);
    });
  });

  describe('DistributeEarningsUseCase', () => {
    it('should persist event, canonical split, and linked allocations without LedgerQueueService', async () => {
      const mockSplitRow = {
        id: 11,
        reference_id: 'consultation_123',
        reference_type: EarningEventType.CALL,
        currency: 'INR',
        gross_amount: '200.00',
        platform_earning: '20.00',
        gst_on_platform_fee: '0.00',
        provider_earning: '180.00',
        seller_agent_earning: '0.00',
        buyer_agent_earning: '0.00',
        client_profile_id: 1,
        provider_profile_id: 2,
        seller_agent_profile_id: null,
        buyer_agent_profile_id: null,
        policy_id: 1,
        policy_version: 1,
        settlement_result: null,
        created_at: new Date(),
      };

      const insertedTables: any[] = [];
      const mockDb = {
        select: vi
          .fn()
          .mockReturnValueOnce({
            from: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([]), // no existing split
              }),
            }),
          })
          .mockReturnValueOnce({
            from: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                limit: vi.fn().mockResolvedValue([{ id: 55 }]), // eventRow
              }),
            }),
          }),
        insert: vi.fn().mockImplementation((table) => {
          insertedTables.push(table);
          return {
            values: vi.fn().mockReturnValue({
              onConflictDoNothing: vi.fn().mockReturnValue({
                returning: vi.fn().mockResolvedValue([mockSplitRow]),
              }),
            }),
          };
        }),
      } as any;

      const mockResolver = {
        resolve: vi.fn().mockResolvedValue(defaultPolicySnapshot),
      } as unknown as EarningPolicyResolver;

      const useCase = new DistributeEarningsUseCase(mockDb, mockResolver);
      const { split, result, created } = await useCase.settle({
        referenceId: 'consultation_123',
        eventType: EarningEventType.CALL,
        grossAmount: 200,
        durationMinutes: 10,
        providerProfileId: 2,
        clientProfileId: 1,
      });

      expect(created).toBe(true);
      expect(split.id).toBe('11');
      expect(result.platformEarning).toBe(20);
      expect(result.providerEarning).toBe(180);
      expect(insertedTables).toHaveLength(3); // event, split, allocations
    });

    it('should return existing split idempotently without inserting again', async () => {
      const existingSplit = {
        id: 11,
        reference_id: 'consultation_123',
        reference_type: EarningEventType.CALL,
        currency: 'INR',
        gross_amount: '200.00',
        platform_earning: '20.00',
        gst_on_platform_fee: '0.00',
        provider_earning: '180.00',
        seller_agent_earning: '0.00',
        buyer_agent_earning: '0.00',
        client_profile_id: 1,
        provider_profile_id: 2,
        seller_agent_profile_id: null,
        buyer_agent_profile_id: null,
        policy_id: 1,
        policy_version: 1,
        settlement_result: null,
        created_at: new Date(),
      };

      const insertSpy = vi.fn();
      const mockDb = {
        select: vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue([existingSplit]),
            }),
          }),
        }),
        insert: insertSpy,
      } as any;

      const mockResolver = {
        resolve: vi.fn(),
      } as unknown as EarningPolicyResolver;

      const useCase = new DistributeEarningsUseCase(mockDb, mockResolver);
      const { split, created } = await useCase.settle({
        referenceId: 'consultation_123',
        eventType: EarningEventType.CALL,
        grossAmount: 200,
        durationMinutes: 10,
      });

      expect(created).toBe(false);
      expect(split.id).toBe('11');
      expect(insertSpy).not.toHaveBeenCalled();
      expect(mockResolver.resolve).not.toHaveBeenCalled();
    });
  });

  describe('GetEarningSplitsUseCase', () => {
    it('should return paginated list of earning splits', async () => {
      const mockRows = [
        {
          id: 1,
          reference_id: 'order_1',
          reference_type: EarningEventType.PRODUCT_ORDER,
          gross_amount: '500.00',
          platform_earning: '50.00',
          gst_on_platform_fee: '7.63',
          provider_earning: '450.00',
          seller_agent_earning: '0.00',
          buyer_agent_earning: '0.00',
          client_profile_id: null,
          provider_profile_id: 10,
          seller_agent_profile_id: null,
          buyer_agent_profile_id: null,
          policy_id: null,
          created_at: new Date(),
        },
      ];

      const mockDb = {
        select: vi
          .fn()
          .mockReturnValueOnce({
            from: vi.fn().mockReturnValue({
              where: vi.fn().mockReturnValue({
                orderBy: vi.fn().mockReturnValue({
                  limit: vi.fn().mockReturnValue({
                    offset: vi.fn().mockResolvedValue(mockRows),
                  }),
                }),
              }),
            }),
          })
          .mockReturnValueOnce({
            from: vi.fn().mockReturnValue({
              where: vi.fn().mockResolvedValue([{ total: 1 }]),
            }),
          }),
      } as any;

      const useCase = new GetEarningSplitsUseCase(mockDb);
      const result = await useCase.execute({ limit: 10, offset: 0 });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].gross_amount).toBe(500);
      expect(result.meta.total).toBe(1);
    });

    it('should compute earnings summary aggregation', async () => {
      const mockSummary = {
        count: 5,
        totalGross: '2500.00',
        totalPlatformEarning: '250.00',
        totalGst: '38.15',
        totalProviderEarning: '2250.00',
        totalAgentEarning: '0.00',
      };

      const mockDb = {
        select: vi.fn().mockReturnValue({
          from: vi.fn().mockReturnValue({
            where: vi.fn().mockResolvedValue([mockSummary]),
          }),
        }),
      } as any;

      const useCase = new GetEarningSplitsUseCase(mockDb);
      const result = await useCase.summary({});

      expect(result.count).toBe(5);
      expect(result.totalGross).toBe(2500);
      expect(result.totalPlatformEarning).toBe(250);
      expect(result.totalProviderEarning).toBe(2250);
    });
  });

  describe('ManageEarningPoliciesUseCase', () => {
    it('should create policy and tiers in transaction', async () => {
      const mockPolicyRow = {
        id: 1,
        code: 'POLICY_TEST',
        name: 'Standard Consultation Policy',
        category: 'consultation',
        type: 'realtime_consultation',
        currency: 'INR',
        effective_from: new Date(),
        effective_until: null,
      };

      const mockDb = {
        transaction: vi.fn().mockImplementation(async (cb) => {
          const tx = {
            insert: vi
              .fn()
              .mockReturnValueOnce({
                values: vi.fn().mockReturnValue({
                  returning: vi.fn().mockResolvedValue([mockPolicyRow]),
                }),
              })
              .mockReturnValueOnce({
                values: vi.fn().mockResolvedValue([]),
              }),
          };
          return cb(tx);
        }),
      } as any;

      const useCase = new ManageEarningPoliciesUseCase(mockDb);
      const result = await useCase.createPolicy({
        name: 'Standard Consultation Policy',
        tiers: [
          {
            min_threshold: 0,
            max_threshold: 500,
            platform_rate: 2,
            agent_rate: 0,
          },
        ],
      } as any);

      expect(result.id).toBe(1);
      expect(result.name).toBe('Standard Consultation Policy');
    });

    it('should list all policies ordered by created_at DESC', async () => {
      const mockDb = {
        query: {
          earningPolicies: {
            findMany: vi.fn().mockResolvedValue([
              { id: 1, name: 'Policy 1' },
              { id: 2, name: 'Policy 2' },
            ]),
          },
        },
      } as any;

      const useCase = new ManageEarningPoliciesUseCase(mockDb);
      const result = await useCase.listPolicies();

      expect(result).toHaveLength(2);
    });

    it('should throw NotFoundException if policy by id is not found', async () => {
      const mockDb = {
        query: {
          earningPolicies: {
            findFirst: vi.fn().mockResolvedValue(null),
          },
        },
      } as any;

      const useCase = new ManageEarningPoliciesUseCase(mockDb);
      await expect(useCase.getPolicyById(999)).rejects.toThrow(
        NotFoundException,
      );
    });
  });
});
