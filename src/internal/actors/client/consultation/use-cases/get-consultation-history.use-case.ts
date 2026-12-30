import { Inject, Injectable } from '@nestjs/common';
import {
  and,
  count,
  desc,
  eq,
  ilike,
  inArray,
  or,
  type SQL,
} from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import {
  consultationBillings,
  consultations,
  consultationSessions,
  expertAccounts,
  reviews,
  users,
} from '@/core/drizzledb/schema';
import { GetConsultationHistoryDto } from '@/internal/actors/client/consultation/dto/get-consultation-history.dto';
import { ConsultationMode } from '@/internal/consultation/enums';
import { ApiResponse, PaginatedApiResponse } from '@/shared/http/responses';

const DISPLAY_ID_PREFIX: Record<ConsultationMode, string> = {
  [ConsultationMode.CHAT]: 'AIB-CHAT',
  [ConsultationMode.VOICE]: 'AIB-CALL',
  [ConsultationMode.VIDEO]: 'AIB-VID',
};

/**
 * Client-facing consultation history item.
 */
export interface ClientConsultationHistoryItem {
  id: number;
  display_id: string;
  mode: string;
  status: string;
  started_at: Date | null;
  ended_at: Date | null;
  duration_seconds: number;
  created_at: Date;
  rate_per_minute: number;
  total_cost: number;
  payable_amount: number;
  wallet_deduction: number;
  promotional_discount: number;
  consumed_promotional_seconds: number;
  expert: {
    id: number;
    name: string;
    avatar: string | null;
    specialization: string | null;
  };
  review: {
    rating: number;
    comment: string | null;
  } | null;
}

const roundMoney = (value: string | number | null | undefined): number =>
  Math.round(Number(value ?? 0) * 100) / 100;

/**
 * Retrieves paginated consultation history for an authenticated client.
 */
@Injectable()
export class GetConsultationHistoryUseCase {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  /**
   * Queries consultations belonging to `clientId` with optional mode, status,
   * and search filters, enriched with expert profile, billing, and review data.
   *
   * @param {number} clientId - Authenticated client account ID.
   * @param {GetConsultationHistoryDto} dto - Pagination and filter query options.
   * @returns {Promise<PaginatedApiResponse<ClientConsultationHistoryItem>>} Symmetric paginated history response.
   * @throws {Error} Propagates database query errors.
   */
  async execute(
    clientId: number,
    dto: GetConsultationHistoryDto,
  ): Promise<PaginatedApiResponse<ClientConsultationHistoryItem>> {
    const conditions: SQL[] = [eq(consultations.client_id, clientId)];

    if (dto.mode) {
      conditions.push(eq(consultations.mode, dto.mode));
    }

    if (dto.status) {
      conditions.push(eq(consultations.status, dto.status));
    }

    const trimmedSearch = dto.search?.trim();
    if (trimmedSearch) {
      const cleanedId = trimmedSearch.replace(/^AIB-(CHAT|VID|CALL)-/i, '');
      const parsedId = Number(cleanedId);
      const pattern = `%${trimmedSearch}%`;
      const searchClauses: SQL[] = [
        ilike(expertAccounts.name, pattern),
        ilike(users.name, pattern),
      ];
      if (Number.isInteger(parsedId) && parsedId > 0) {
        searchClauses.push(eq(consultations.id, parsedId));
      }
      const searchCondition = or(...searchClauses);
      if (searchCondition) {
        conditions.push(searchCondition);
      }
    }

    const whereClause = and(...conditions);

    const [totalRow] = await this.db
      .select({ total: count() })
      .from(consultations)
      .leftJoin(expertAccounts, eq(consultations.expert_id, expertAccounts.id))
      .leftJoin(users, eq(expertAccounts.user_id, users.id))
      .where(whereClause);

    const total = Number(totalRow?.total ?? 0);
    if (total === 0) {
      return ApiResponse.paginated([], dto.page, dto.limit, 0);
    }

    const rows = await this.db
      .select({
        id: consultations.id,
        expertId: consultations.expert_id,
        mode: consultations.mode,
        status: consultations.status,
        durationSeconds: consultations.duration_seconds,
        startedAt: consultations.started_at,
        endedAt: consultations.ended_at,
        createdAt: consultations.created_at,
        expertName: expertAccounts.name,
        expertAvatar: expertAccounts.avatar,
        expertSpecialization: expertAccounts.specialization,
        expertUserName: users.name,
        expertUserAvatar: users.avatar,
        settlementSnapshot: consultationBillings.settlement_snapshot,
        grossEarning: consultationBillings.gross_earning,
        ratePerMinute: consultationBillings.rate_per_minute,
        promotionalDiscount: consultationBillings.promotional_discount,
        payableAmount: consultationBillings.payable_amount,
        walletDeduction: consultationBillings.wallet_deduction,
        consumedPromotionalSeconds:
          consultationBillings.consumed_promotional_seconds,
      })
      .from(consultations)
      .leftJoin(expertAccounts, eq(consultations.expert_id, expertAccounts.id))
      .leftJoin(users, eq(expertAccounts.user_id, users.id))
      .leftJoin(
        consultationBillings,
        eq(consultations.id, consultationBillings.consultation_id),
      )
      .where(whereClause)
      .orderBy(desc(consultations.created_at))
      .limit(dto.limit)
      .offset(dto.offset);

    const reviewMap = await this.loadReviewsByConsultation(
      rows.map((r) => r.id),
    );

    const items: ClientConsultationHistoryItem[] = rows.map((row) => {
      const mode = row.mode as ConsultationMode;
      const prefix = DISPLAY_ID_PREFIX[mode] ?? 'AIB-CHAT';

      return {
        id: row.id,
        display_id: `${prefix}-${row.id}`,
        mode: row.mode,
        status: row.status,
        started_at: row.startedAt,
        ended_at: row.endedAt,
        duration_seconds: row.durationSeconds ?? 0,
        created_at: row.createdAt,
        rate_per_minute: roundMoney(
          row.settlementSnapshot?.ratePerMinute ?? row.ratePerMinute,
        ),
        total_cost: roundMoney(
          row.settlementSnapshot?.grossAmount ?? row.grossEarning,
        ),
        payable_amount: roundMoney(row.payableAmount),
        wallet_deduction: roundMoney(row.walletDeduction),
        promotional_discount: roundMoney(row.promotionalDiscount),
        consumed_promotional_seconds: Math.max(
          0,
          Math.floor(Number(row.consumedPromotionalSeconds ?? 0)),
        ),
        expert: {
          id: row.expertId,
          name: row.expertName || row.expertUserName || 'Expert',
          avatar: row.expertUserAvatar || row.expertAvatar || null,
          specialization: row.expertSpecialization ?? null,
        },
        review: reviewMap.get(row.id) ?? null,
      };
    });

    return ApiResponse.paginated(items, dto.page, dto.limit, total);
  }

  private async loadReviewsByConsultation(
    consultationIds: number[],
  ): Promise<Map<number, { rating: number; comment: string | null }>> {
    const result = new Map<
      number,
      { rating: number; comment: string | null }
    >();
    if (consultationIds.length === 0) {
      return result;
    }

    const sessionRows = await this.db
      .select({
        id: consultationSessions.id,
        consultationId: consultationSessions.consultation_id,
      })
      .from(consultationSessions)
      .where(inArray(consultationSessions.consultation_id, consultationIds));

    const sessionToConsultation = new Map<number, number>();
    const sessionIds: number[] = [];
    for (const session of sessionRows) {
      sessionToConsultation.set(session.id, session.consultationId);
      sessionIds.push(session.id);
    }

    const lookupIds = [...sessionIds, ...consultationIds];
    if (lookupIds.length === 0) {
      return result;
    }

    const reviewRows = await this.db
      .select({
        rating: reviews.rating,
        comment: reviews.comment,
        sessionId: reviews.session_id,
        callSessionId: reviews.call_session_id,
      })
      .from(reviews)
      .where(
        or(
          inArray(reviews.session_id, lookupIds),
          inArray(reviews.call_session_id, lookupIds),
        ),
      );

    for (const rev of reviewRows) {
      const consultationId =
        (rev.sessionId ? sessionToConsultation.get(rev.sessionId) : null) ??
        rev.sessionId ??
        rev.callSessionId;
      if (consultationId && !result.has(consultationId)) {
        result.set(consultationId, {
          rating: Number(rev.rating),
          comment: rev.comment ?? null,
        });
      }
    }

    return result;
  }
}
