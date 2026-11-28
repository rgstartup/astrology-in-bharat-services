import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { ConsultationStatus } from '@/internal/consultation/enums';
import { GetConsultationSummaryUseCase } from '../use-cases/get-consultation-summary.use-case';

function makeDb(results: unknown[][]) {
  let idx = 0;
  const select = vi.fn().mockImplementation(() => ({
    from: vi.fn().mockImplementation(() => ({
      where: vi.fn().mockImplementation(() => ({
        limit: vi.fn().mockImplementation(() => Promise.resolve(results[idx++] ?? [])),
      })),
    })),
  }));
  return { select } as unknown as ConstructorParameters<typeof GetConsultationSummaryUseCase>[0];
}

describe('GetConsultationSummaryUseCase', () => {
  it('throws NotFoundException when consultation does not exist', async () => {
    const useCase = new GetConsultationSummaryUseCase(makeDb([[]]));
    await expect(useCase.execute(999, 10)).rejects.toThrow(NotFoundException);
  });

  it('throws ForbiddenException when caller is not the owning client', async () => {
    const useCase = new GetConsultationSummaryUseCase(
      makeDb([[{ id: 1, client_id: 20, status: ConsultationStatus.COMPLETED }]]),
    );
    await expect(useCase.execute(1, 10)).rejects.toThrow(ForbiddenException);
  });

  it('returns settled billing summary and wallet remainingBalance for owning client', async () => {
    const useCase = new GetConsultationSummaryUseCase(
      makeDb([
        [{ id: 1, client_id: 10, status: ConsultationStatus.COMPLETED, duration_seconds: 120 }],
        [
          {
            billable_seconds: 120,
            billable_minutes: '2.00',
            rate_per_minute: '25.00',
            gross_earning: '50.00',
            promotional_discount: '25.00',
            consumed_promotional_seconds: 60,
            wallet_deduction: '25.00',
            payable_amount: '25.00',
            currency: 'INR',
          },
        ],
        [{ balance: '175.00' }],
      ]),
    );

    const summary = await useCase.execute(1, 10);
    expect(summary).toEqual({
      status: 'completed',
      reason: 'manual',
      durationSeconds: 120,
      durationMinutes: 2,
      ratePerMinute: 25,
      grossAmount: 50,
      promotionalDiscount: 25,
      consumedPromotionalSeconds: 60,
      isFree: true,
      freeMinutes: 1,
      amountDeducted: 25,
      payableAmount: 25,
      remainingBalance: 175,
      currency: 'INR',
    });
  });
});
