import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { GetConsultationHistoryDto } from '@/internal/actors/client/consultation/dto/get-consultation-history.dto';
import { GetConsultationHistoryUseCase } from '@/internal/actors/client/consultation/use-cases/get-consultation-history.use-case';
import {
  ConsultationMode,
  ConsultationStatus,
} from '@/internal/consultation/enums';
import { PaginatedApiResponse } from '@/shared/http/responses';

function makeDto(
  overrides: Partial<GetConsultationHistoryDto> = {},
): GetConsultationHistoryDto {
  const dto = new GetConsultationHistoryDto();
  Object.assign(dto, overrides);
  return dto;
}

describe('GetConsultationHistoryUseCase', () => {
  it('returns empty ApiResponse.paginated without querying rows when total is 0', async () => {
    const countChain = {
      from: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([{ total: 0 }]),
    };

    const db = {
      select: vi.fn().mockReturnValueOnce(countChain),
    } as any;

    const useCase = new GetConsultationHistoryUseCase(db);
    const result = await useCase.execute(42, makeDto());

    expect(result).toBeInstanceOf(PaginatedApiResponse);
    expect(result.data).toEqual([]);
    expect(result.meta.pagination).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    expect(db.select).toHaveBeenCalledTimes(1);
  });

  it('maps consultation rows, billing, expert profile, and correlated reviews', async () => {
    const createdAt = new Date('2026-12-01T10:00:00Z');
    const startedAt = new Date('2026-12-01T10:01:00Z');
    const endedAt = new Date('2026-12-01T10:11:00Z');

    const countChain = {
      from: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([{ total: 1 }]),
    };

    const rowsChain = {
      from: vi.fn().mockReturnThis(),
      leftJoin: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      offset: vi.fn().mockResolvedValue([
        {
          id: 101,
          expertId: 7,
          mode: ConsultationMode.VOICE,
          status: ConsultationStatus.COMPLETED,
          durationSeconds: 600,
          startedAt,
          endedAt,
          createdAt,
          expertName: 'Acharya Dev',
          expertAvatar: 'expert.jpg',
          expertSpecialization: 'Vedic Astrology',
          expertUserName: 'Dev User',
          expertUserAvatar: 'user.jpg',
          grossEarning: '250.50',
          ratePerMinute: '25.00',
          promotionalDiscount: '20.00',
          payableAmount: '230.50',
          walletDeduction: '230.50',
          consumedPromotionalSeconds: 48,
        },
      ]),
    };

    const sessionsChain = {
      from: vi.fn().mockReturnThis(),
      where: vi
        .fn()
        .mockResolvedValue([{ id: 501, consultationId: 101 }]),
    };

    const reviewsChain = {
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockResolvedValue([
        {
          rating: 5,
          comment: 'Very accurate reading',
          sessionId: 501,
          callSessionId: null,
        },
      ]),
    };

    const db = {
      select: vi
        .fn()
        .mockReturnValueOnce(countChain)
        .mockReturnValueOnce(rowsChain)
        .mockReturnValueOnce(sessionsChain)
        .mockReturnValueOnce(reviewsChain),
    } as any;

    const useCase = new GetConsultationHistoryUseCase(db);
    const result = await useCase.execute(
      42,
      makeDto({
        mode: ConsultationMode.VOICE,
        status: ConsultationStatus.COMPLETED,
        search: 'AIB-CALL-101',
        page: 1,
        limit: 5,
      }),
    );

    expect(result).toBeInstanceOf(PaginatedApiResponse);
    expect(result.meta.pagination).toMatchObject({
      page: 1,
      limit: 5,
      totalItems: 1,
      totalPages: 1,
    });
    expect(result.data).toEqual([
      {
        id: 101,
        display_id: 'AIB-CALL-101',
        mode: ConsultationMode.VOICE,
        status: ConsultationStatus.COMPLETED,
        started_at: startedAt,
        ended_at: endedAt,
        duration_seconds: 600,
        created_at: createdAt,
        rate_per_minute: 25,
        total_cost: 250.5,
        payable_amount: 230.5,
        wallet_deduction: 230.5,
        promotional_discount: 20,
        consumed_promotional_seconds: 48,
        expert: {
          id: 7,
          name: 'Acharya Dev',
          avatar: 'user.jpg',
          specialization: 'Vedic Astrology',
        },
        review: {
          rating: 5,
          comment: 'Very accurate reading',
        },
      },
    ]);
  });
});
