import 'reflect-metadata';
import { describe, expect, it, vi } from 'vitest';
import { GetConsultationTopicsDto } from '@/internal/consultation/consultation/dto/get-consultation-topics.dto';
import { GetConsultationTopicsUseCase } from '@/internal/consultation/consultation/use-cases/get-consultation-topics.use-case';
import { PaginatedApiResponse } from '@/shared/http/responses';

function createMockDb(items: unknown[], total: number) {
  const limitCalls: number[] = [];
  const offsetCalls: number[] = [];
  const orderByCalls: unknown[][] = [];
  const whereCalls: unknown[] = [];

  const dataChain = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockImplementation((arg: unknown) => {
      whereCalls.push(arg);
      return dataChain;
    }),
    orderBy: vi.fn().mockImplementation((...args: unknown[]) => {
      orderByCalls.push(args);
      return dataChain;
    }),
    limit: vi.fn().mockImplementation((n: number) => {
      limitCalls.push(n);
      return dataChain;
    }),
    offset: vi.fn().mockImplementation((n: number) => {
      offsetCalls.push(n);
      return Promise.resolve(items);
    }),
  };

  const countChain = {
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockResolvedValue([{ total }]),
  };

  let selectCall = 0;
  const db = {
    select: vi.fn().mockImplementation(() => {
      selectCall += 1;
      return selectCall === 1 ? dataChain : countChain;
    }),
  } as any;

  return { db, dataChain, countChain, limitCalls, offsetCalls, orderByCalls, whereCalls };
}

function makeDto(overrides: Partial<GetConsultationTopicsDto> = {}): GetConsultationTopicsDto {
  const dto = new GetConsultationTopicsDto();
  Object.assign(dto, overrides);
  return dto;
}

describe('GetConsultationTopicsUseCase', () => {
  it('defaults to active topics, sort_order ASC, and returns ApiResponse.paginated', async () => {
    const sampleTopics = [
      {
        id: 1,
        title: 'Love & Relationships',
        slug: 'love-relationships',
        description: 'Compatibility, breakup & soulmates',
        icon: null,
        is_active: true,
        sort_order: 1,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ];
    const { db, limitCalls, offsetCalls, orderByCalls } = createMockDb(sampleTopics, 8);

    const useCase = new GetConsultationTopicsUseCase(db);
    const result = await useCase.execute(makeDto());

    expect(result).toBeInstanceOf(PaginatedApiResponse);
    expect(result.success).toBe(true);
    expect(result.type).toBe('paginated');
    expect(result.data).toEqual(sampleTopics);
    expect(result.meta.pagination).toMatchObject({
      page: 1,
      limit: 10,
      totalItems: 8,
      totalPages: 1,
      hasNextPage: false,
      hasPreviousPage: false,
    });
    expect(limitCalls).toEqual([10]);
    expect(offsetCalls).toEqual([0]);
    // sort_order primary sort -> single orderBy clause
    expect(orderByCalls[0]).toHaveLength(1);
  });

  it('applies is_active=false, search filter, secondary sort_order tiebreaker, and pagination', async () => {
    const { db, limitCalls, offsetCalls, orderByCalls, whereCalls } = createMockDb([], 12);

    const useCase = new GetConsultationTopicsUseCase(db);
    const result = await useCase.execute(
      makeDto({
        is_active: false,
        search: '  kundli ',
        sort_by: 'title',
        order: 'DESC',
        page: 2,
        limit: 5,
      }),
    );

    expect(result).toBeInstanceOf(PaginatedApiResponse);
    expect(result.meta.pagination).toMatchObject({
      page: 2,
      limit: 5,
      totalItems: 12,
      totalPages: 3,
      hasNextPage: true,
      hasPreviousPage: true,
    });
    expect(limitCalls).toEqual([5]);
    expect(offsetCalls).toEqual([5]);
    // non-sort_order sort -> primary + sort_order ASC tiebreaker
    expect(orderByCalls[0]).toHaveLength(2);
    expect(whereCalls).toHaveLength(1);
  });

  it('ignores blank search strings', async () => {
    const { db, countChain } = createMockDb([], 0);

    const useCase = new GetConsultationTopicsUseCase(db);
    const result = await useCase.execute(makeDto({ search: '   ' }));

    expect(result.data).toEqual([]);
    expect(result.meta.pagination.totalItems).toBe(0);
    expect(countChain.where).toHaveBeenCalledTimes(1);
  });
});
