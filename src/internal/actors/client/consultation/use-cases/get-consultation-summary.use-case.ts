import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import { consultationBillings, consultations } from '@/core/drizzledb/schema';
import { getClientWalletBalance } from '@/internal/actors/client/wallet/release-consultation-hold';
import { ConsultationStatus } from '@/internal/consultation/enums';
import type { ConsultationSessionSummary } from '@/internal/consultation/orchestrator/consultation-orchestrator.types';

const STATUS_TO_SUMMARY_STATUS: Partial<
  Record<ConsultationStatus, ConsultationSessionSummary['status']>
> = {
  [ConsultationStatus.COMPLETED]: 'completed',
  [ConsultationStatus.CLOSED]: 'completed',
  [ConsultationStatus.REOPENED]: 'completed',
  [ConsultationStatus.CANCELLED]: 'cancelled',
  [ConsultationStatus.REJECTED]: 'cancelled',
  [ConsultationStatus.EXPIRED]: 'expired',
};

/**
 * Retrieves the authoritative backend-generated billing and duration summary
 * for a client consultation (used on page refresh or late rejoin).
 */
@Injectable()
export class GetConsultationSummaryUseCase {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: DrizzleDb,
  ) {}

  /**
   * Loads the consultation and its settled billing record for the owning client.
   *
   * @param consultationId - Consultation ID to summarize.
   * @param clientId - Authenticated client ID.
   * @returns Authoritative `ConsultationSessionSummary` including remaining wallet balance.
   * @throws NotFoundException When the consultation does not exist.
   * @throws ForbiddenException When the caller is not the consultation's client.
   */
  async execute(
    consultationId: number,
    clientId: number,
  ): Promise<ConsultationSessionSummary> {
    const [row] = await this.db
      .select()
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Consultation not found');
    }

    if (row.client_id !== clientId) {
      throw new ForbiddenException('Not authorized to view this consultation summary');
    }

    const [billing] = await this.db
      .select()
      .from(consultationBillings)
      .where(eq(consultationBillings.consultation_id, consultationId))
      .limit(1);

    const remainingBalance = await getClientWalletBalance(this.db, row.client_id);

    const snapshot = billing?.settlement_snapshot ?? null;
    const summaryStatus =
      STATUS_TO_SUMMARY_STATUS[row.status as ConsultationStatus] ?? 'completed';
    const durationSeconds =
      snapshot?.billableSeconds ?? billing?.billable_seconds ?? row.duration_seconds ?? 0;
    const promoSeconds = billing?.consumed_promotional_seconds ?? 0;
    const rate = snapshot?.ratePerMinute ?? (billing ? Number(billing.rate_per_minute) : 0);

    return {
      status: summaryStatus,
      reason:
        summaryStatus === 'cancelled'
          ? 'never_started'
          : summaryStatus === 'expired'
            ? 'expired'
            : 'manual',
      durationSeconds,
      durationMinutes:
        snapshot?.billableMinutes ??
        (billing
          ? Number(billing.billable_minutes)
          : Math.round((durationSeconds / 60) * 100) / 100),
      ratePerMinute: rate,
      grossAmount: snapshot?.grossAmount ?? (billing ? Number(billing.gross_earning) : 0),
      promotionalDiscount: billing ? Number(billing.promotional_discount) : 0,
      consumedPromotionalSeconds: promoSeconds,
      isFree: promoSeconds > 0,
      freeMinutes: Math.round((promoSeconds / 60) * 100) / 100,
      amountDeducted: billing ? Number(billing.wallet_deduction) : 0,
      payableAmount: billing ? Number(billing.payable_amount) : 0,
      ...(remainingBalance !== null ? { remainingBalance } : {}),
      currency: snapshot?.currency ?? billing?.currency ?? 'INR',
    };
  }
}
