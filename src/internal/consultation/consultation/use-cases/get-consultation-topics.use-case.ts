import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, desc, eq, ilike, or, type SQL } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import {
  consultationTopics,
  type ConsultationTopicRow,
} from '@/core/drizzledb/schema/taxonomy';
import { GetConsultationTopicsDto } from '@/internal/consultation/consultation/dto/get-consultation-topics.dto';
import { ApiResponse, PaginatedApiResponse } from '@/shared/http/responses';

const SORT_COLUMNS = {
  sort_order: consultationTopics.sort_order,
  title: consultationTopics.title,
  created_at: consultationTopics.created_at,
} as const;

/**
 * Queries the canonical `taxonomy.consultation_topics` catalog with
 * filtering, sorting, and pagination.
 */
@Injectable()
export class GetConsultationTopicsUseCase {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  /**
   * Lists consultation topics matching the provided filter and pagination options.
   *
   * @param {GetConsultationTopicsDto} dto - Query filters, sort options, and pagination bounds.
   * @returns {Promise<PaginatedApiResponse<ConsultationTopicRow>>} Symmetric paginated topic response.
   * @throws {Error} Propagates database query errors.
   */
  async execute(
    dto: GetConsultationTopicsDto,
  ): Promise<PaginatedApiResponse<ConsultationTopicRow>> {
    const conditions: SQL[] = [
      eq(consultationTopics.is_active, dto.is_active ?? true),
    ];

    const trimmedSearch = dto.search?.trim();
    if (trimmedSearch) {
      const pattern = `%${trimmedSearch}%`;
      const searchCondition = or(
        ilike(consultationTopics.title, pattern),
        ilike(consultationTopics.description, pattern),
        ilike(consultationTopics.slug, pattern),
      );
      if (searchCondition) {
        conditions.push(searchCondition);
      }
    }

    const whereClause = and(...conditions);
    const sortKey = dto.sort_by ?? 'sort_order';
    const sortColumn = SORT_COLUMNS[sortKey];
    const orderDirection =
      (dto.order ?? 'ASC').toUpperCase() === 'DESC' ? desc : asc;
    const orderByClauses =
      sortKey === 'sort_order'
        ? [orderDirection(sortColumn)]
        : [orderDirection(sortColumn), asc(consultationTopics.sort_order)];

    const [items, countRows] = await Promise.all([
      this.db
        .select()
        .from(consultationTopics)
        .where(whereClause)
        .orderBy(...orderByClauses)
        .limit(dto.limit)
        .offset(dto.offset),
      this.db
        .select({ total: count() })
        .from(consultationTopics)
        .where(whereClause),
    ]);

    const total = Number(countRows[0]?.total ?? 0);

    return ApiResponse.paginated(items, dto.page, dto.limit, total);
  }
}
