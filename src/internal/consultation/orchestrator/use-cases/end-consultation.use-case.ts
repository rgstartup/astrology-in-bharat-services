import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { Server } from "socket.io";
import { DRIZZLE } from "@/core/drizzledb/drizzle.constants";
import type { DrizzleDb, DrizzleTx } from "@/core/drizzledb/drizzle.types";
import {
  consultationSessions,
  consultations,
  consultationBillings,
  type ConsultationRow,
} from "@/core/drizzledb/schema";
import {
  ConsultationSessionStatus,
  ConsultationStatus,
} from "@/internal/consultation/enums";
import { PresenceService } from "@/internal/actors/expert/presence/presence.service";
import { EventEmitter2 } from "@nestjs/event-emitter";
import {
  getClientWalletBalance,
  releaseConsultationHold,
  settleConsultationHold,
} from "@/internal/actors/client/wallet/release-consultation-hold";
import { PromotionsService } from "@/internal/promotions/promotions.service";
import { DistributeEarningsUseCase } from "@/internal/finance/earnings/use-cases/distribute-earnings.use-case";
import { EarningEventType } from "@/internal/finance/earnings/enum";
import type { ConsultationBillingSnapshot } from "@/internal/finance/earnings/settlement.types";
import { creditWalletInTx } from "@/internal/finance/wallet/settle-wallet-credit";
import { TransactionPurpose } from "@/internal/finance/wallet/enum";
import { SOCKET_EVENTS } from "@/internal/realtime/constants/socket-events.constant";
import { SOCKET_ROOMS } from "@/internal/realtime/constants/socket-rooms.constant";
import { CONSULTATION_ENDED_EVENT } from "../consultation-orchestrator.events";
import { ChatModeAdapter } from "../adapters/chat-mode.adapter";
import { VoiceModeAdapter } from "../adapters/voice-mode.adapter";
import { VideoModeAdapter } from "../adapters/video-mode.adapter";
import { VoiceService } from "@/external/voice";
import { ConsultationBudgetEngine } from "../consultation-budget.engine";
import {
  ConsultationEndedPayload,
  ConsultationModeType,
  ConsultationSessionSummary,
  EndConsultationCommand,
  IConsultationModeAdapter,
  toConsultationModeType,
} from "../consultation-orchestrator.types";

interface SettlementOutcome {
  summary: ConsultationSessionSummary;
  clientRemainingBalance: number | null;
}

const round2 = (value: number): string =>
  (Math.round(value * 100) / 100).toFixed(2);

/**
 * Finalizes and terminates an active or accepted consultation.
 *
 * Responsibilities:
 * - Update consultation status to `COMPLETED` and record `ended_at` in DB.
 * - Complete active `consultation_sessions` row.
 * - Refund the wallet hold when the consultation never started; settle it
 *   (promo consumption, canonical earning split, billing snapshot, wallet debit/credit) when it did.
 * - Set expert presence back to `IDLE` via `PresenceService`.
 * - Delegate teardown to the target mode adapter (`onEnd`).
 * - Broadcast `consultation:ended` payload to participants.
 */
@Injectable()
export class EndConsultationUseCase {
  private readonly adapters: Map<
    ConsultationModeType,
    IConsultationModeAdapter
  >;

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly presence: PresenceService,
    private readonly budget: ConsultationBudgetEngine,
    private readonly promotions: PromotionsService,
    private readonly distributeEarnings: DistributeEarningsUseCase,
    private readonly eventEmitter: EventEmitter2,
    chatAdapter: ChatModeAdapter,
    voiceAdapter: VoiceModeAdapter,
    videoAdapter: VideoModeAdapter,
    private readonly voiceService: VoiceService,
  ) {
    this.adapters = new Map<ConsultationModeType, IConsultationModeAdapter>([
      ["chat", chatAdapter],
      ["voice", voiceAdapter],
      ["video", videoAdapter],
    ]);
  }

  /**
   * Executes the end consultation workflow.
   *
   * A consultation that never started (no session ever became active) is
   * cancelled instead of completed and the wallet hold taken at request time
   * is refunded: the client waited in the lobby and got no service.
   *
   * @param server - Authoritative Socket.IO server instance.
   * @param command - Command containing consultationId, ending actor, and termination reason.
   * @returns Consultation ended payload with duration and reason.
   * @throws NotFoundException If consultation does not exist.
   */
  async execute(
    server: Server | null | undefined,
    command: EndConsultationCommand,
  ): Promise<ConsultationEndedPayload> {
    const row = await this.loadConsultation(command.consultationId);
    const mode = toConsultationModeType(row.mode);
    const now = new Date();
    const neverStarted = !row.started_at;
    const endReason =
      command.reason ?? (neverStarted ? "never_started" : "manual");

    const affordability = await this.budget.calculateAffordability(
      row.id,
      mode,
    );
    const durationSeconds = neverStarted
      ? 0
      : (affordability?.elapsedSeconds ?? row.duration_seconds);

    const ratePerMinute = affordability?.ratePerMinute ?? 0;

    let lastSessionId: number | undefined;
    let outcome: SettlementOutcome;

    await this.db.transaction(async (tx) => {
      const transitioned = await this.transitionConsultationStatus(
        tx,
        command.consultationId,
        neverStarted,
        durationSeconds,
        now,
      );

      // Idempotency / concurrency guard: if another request already ended
      // this consultation, return the existing billing summary without
      // re-running settlement, promo burn, or wallet credits.
      if (!transitioned) {
        outcome = await this.buildExistingSummary(
          tx,
          row,
          neverStarted,
          endReason,
        );
        return;
      }

      lastSessionId = await this.completeActiveSessions(
        tx,
        command.consultationId,
        neverStarted,
        now,
      );

      outcome = neverStarted
        ? await this.cancelNeverStarted(tx, row, ratePerMinute, endReason)
        : await this.settleCompletedConsultation(
            tx,
            row,
            mode,
            durationSeconds,
            ratePerMinute,
            endReason,
            now,
          );
    });

    await this.runPostEndCleanup(row.id, row.expert_id, mode);

    const payload: ConsultationEndedPayload = {
      consultationId: row.id,
      sessionId: lastSessionId,
      mode,
      endedBy: String(command.actorId),
      reason: command.reason ?? "manual",
      totalDurationSeconds: durationSeconds,
      summary: outcome!.summary,
      timestamp: now.toISOString(),
    };

    this.emitEndedEvents(server, row, payload, outcome!.clientRemainingBalance);
    return payload;
  }

  /**
   * Returns the mode adapter responsible for teardown of the consultation mode.
   *
   * @param mode - Consultation mode (`chat`, `voice`, or `video`).
   * @returns Matching mode adapter instance.
   * @throws BadRequestException If mode has no registered adapter.
   */
  private getAdapter(mode: ConsultationModeType): IConsultationModeAdapter {
    const adapter = this.adapters.get(mode);
    if (!adapter) throw new BadRequestException(`Unsupported mode: ${mode}`);
    return adapter;
  }

  /**
   * Loads the consultation row by id or throws if missing.
   *
   * @param consultationId - Consultation primary key.
   * @returns Consultation database row.
   * @throws NotFoundException If consultation does not exist.
   */
  private async loadConsultation(
    consultationId: number,
  ): Promise<ConsultationRow> {
    const [row] = await this.db
      .select()
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (!row) throw new NotFoundException("Consultation not found");
    return row;
  }

  /**
   * Atomically transitions an `ACCEPTED`/`ACTIVE` consultation to `COMPLETED`
   * (or `CANCELLED` if it never started). Acts as the concurrency/idempotency guard.
   *
   * @param tx - Active Drizzle transaction.
   * @param consultationId - Consultation primary key.
   * @param neverStarted - True when the consultation has no `started_at` timestamp.
   * @param durationSeconds - Final billable duration in seconds.
   * @param now - Authoritative completion timestamp.
   * @returns True if this request performed the transition, false if already ended.
   */
  private async transitionConsultationStatus(
    tx: DrizzleTx,
    consultationId: number,
    neverStarted: boolean,
    durationSeconds: number,
    now: Date,
  ): Promise<boolean> {
    const [transitioned] = await tx
      .update(consultations)
      .set({
        status: neverStarted
          ? ConsultationStatus.CANCELLED
          : ConsultationStatus.COMPLETED,
        duration_seconds: durationSeconds,
        ended_at: now,
        updated_at: now,
        ...(neverStarted ? { cancelled_at: now } : {}),
      })
      .where(
        and(
          eq(consultations.id, consultationId),
          inArray(consultations.status, [
            ConsultationStatus.ACCEPTED,
            ConsultationStatus.ACTIVE,
          ]),
        ),
      )
      .returning({ id: consultations.id });

    return Boolean(transitioned);
  }

  /**
   * Builds a summary from existing persisted billing data when a concurrent or
   * repeated end request finds the consultation already transitioned.
   * Prefers `settlement_snapshot` with null-safe fallback to legacy columns.
   *
   * @param tx - Active Drizzle transaction.
   * @param row - Consultation database row.
   * @param neverStarted - True when the consultation never became active.
   * @param endReason - Termination reason for the response summary.
   * @returns Existing summary and client's current remaining wallet balance.
   */
  private async buildExistingSummary(
    tx: DrizzleTx,
    row: ConsultationRow,
    neverStarted: boolean,
    endReason: string,
  ): Promise<SettlementOutcome> {
    const [existingBilling] = await tx
      .select()
      .from(consultationBillings)
      .where(eq(consultationBillings.consultation_id, row.id))
      .limit(1);
    const snapshot = existingBilling?.settlement_snapshot ?? null;
    const clientRemainingBalance = await getClientWalletBalance(
      tx,
      row.client_id,
    );
    const promoSeconds = existingBilling?.consumed_promotional_seconds ?? 0;

    return {
      clientRemainingBalance,
      summary: {
        status: neverStarted ? "cancelled" : "completed",
        reason: endReason,
        durationSeconds:
          snapshot?.billableSeconds ??
          existingBilling?.billable_seconds ??
          row.duration_seconds ??
          0,
        durationMinutes:
          snapshot?.billableMinutes ??
          (existingBilling ? Number(existingBilling.billable_minutes) : 0),
        ratePerMinute:
          snapshot?.ratePerMinute ??
          (existingBilling ? Number(existingBilling.rate_per_minute) : 0),
        grossAmount:
          snapshot?.grossAmount ??
          (existingBilling ? Number(existingBilling.gross_earning) : 0),
        promotionalDiscount: existingBilling
          ? Number(existingBilling.promotional_discount)
          : 0,
        consumedPromotionalSeconds: promoSeconds,
        isFree: promoSeconds > 0,
        freeMinutes: Math.round((promoSeconds / 60) * 100) / 100,
        amountDeducted: existingBilling
          ? Number(existingBilling.wallet_deduction)
          : 0,
        payableAmount: existingBilling
          ? Number(existingBilling.payable_amount)
          : 0,
        currency: snapshot?.currency ?? existingBilling?.currency ?? "INR",
      },
    };
  }

  /**
   * Marks pending/active `consultation_sessions` rows as `COMPLETED` (or `CANCELLED`)
   * and clears the trailing `paused` ended_reason on the final session when applicable.
   *
   * @param tx - Active Drizzle transaction.
   * @param consultationId - Consultation primary key.
   * @param neverStarted - True when the consultation never became active.
   * @param now - Authoritative completion timestamp.
   * @returns Latest session id for started consultations, otherwise `undefined`.
   */
  private async completeActiveSessions(
    tx: DrizzleTx,
    consultationId: number,
    neverStarted: boolean,
    now: Date,
  ): Promise<number | undefined> {
    await tx
      .update(consultationSessions)
      .set({
        status: neverStarted
          ? ConsultationSessionStatus.CANCELLED
          : ConsultationSessionStatus.COMPLETED,
        ended_at: now,
        updated_at: now,
      })
      .where(
        and(
          eq(consultationSessions.consultation_id, consultationId),
          inArray(consultationSessions.status, [
            ConsultationSessionStatus.PENDING,
            ConsultationSessionStatus.ACTIVE,
          ]),
        ),
      );

    if (neverStarted) return undefined;

    const [lastPaused] = await tx
      .select({ id: consultationSessions.id })
      .from(consultationSessions)
      .where(
        and(
          eq(consultationSessions.consultation_id, consultationId),
          eq(consultationSessions.ended_reason, "paused"),
        ),
      )
      .orderBy(desc(consultationSessions.id))
      .limit(1);
    const [lastSession] = await tx
      .select({ id: consultationSessions.id })
      .from(consultationSessions)
      .where(eq(consultationSessions.consultation_id, consultationId))
      .orderBy(desc(consultationSessions.id))
      .limit(1);

    if (lastPaused && lastSession && lastPaused.id === lastSession.id) {
      await tx
        .update(consultationSessions)
        .set({ ended_reason: null, updated_at: now })
        .where(eq(consultationSessions.id, lastPaused.id));
    }

    return lastSession?.id ?? undefined;
  }

  /**
   * Releases the client's pre-authorized wallet hold for an unstarted consultation
   * and builds a zero-charge cancelled summary.
   *
   * @param tx - Active Drizzle transaction.
   * @param row - Consultation database row.
   * @param ratePerMinute - Quoted per-minute rate for display.
   * @param endReason - Cancellation reason for the response summary.
   * @returns Zero-charge summary and client's post-release wallet balance.
   */
  private async cancelNeverStarted(
    tx: DrizzleTx,
    row: ConsultationRow,
    ratePerMinute: number,
    endReason: string,
  ): Promise<SettlementOutcome> {
    await releaseConsultationHold(tx, row.client_id, row.id);
    const clientRemainingBalance = await getClientWalletBalance(
      tx,
      row.client_id,
    );

    return {
      clientRemainingBalance,
      summary: {
        status: "cancelled",
        reason: endReason,
        durationSeconds: 0,
        durationMinutes: 0,
        ratePerMinute,
        grossAmount: 0,
        promotionalDiscount: 0,
        consumedPromotionalSeconds: 0,
        isFree: false,
        freeMinutes: 0,
        amountDeducted: 0,
        payableAmount: 0,
        currency: "INR",
      },
    };
  }

  /**
   * Runs full financial settlement for a started consultation inside the active
   * transaction: consumes promotional seconds, settles the client wallet hold,
   * persists canonical `earning_splits` + linked `earning_allocations`, upserts
   * `consultation_billings` with `settlement_snapshot`, and credits the expert wallet.
   *
   * @param tx - Active Drizzle transaction.
   * @param row - Consultation database row.
   * @param mode - Consultation mode (`chat`, `voice`, or `video`).
   * @param durationSeconds - Final billable duration in seconds.
   * @param ratePerMinute - Effective consultation rate per minute.
   * @param endReason - Termination reason for the response summary.
   * @param now - Completion timestamp used as the policy effective timestamp (`ended_at`).
   * @returns Completed settlement summary and client's remaining wallet balance.
   */
  private async settleCompletedConsultation(
    tx: DrizzleTx,
    row: ConsultationRow,
    mode: ConsultationModeType,
    durationSeconds: number,
    ratePerMinute: number,
    endReason: string,
    now: Date,
  ): Promise<SettlementOutcome> {
    const promo = await this.promotions.consumePromotionalSeconds(
      row.client_id,
      row.id,
      durationSeconds,
      tx,
    );

    const billableMinutes = Number(round2(durationSeconds / 60));
    const gross = round2((durationSeconds / 60) * ratePerMinute);
    const discount = round2((promo.consumedSeconds / 60) * ratePerMinute);
    const payable = round2(Math.max(0, Number(gross) - Number(discount)));

    const settle = await settleConsultationHold(
      tx,
      row.client_id,
      row.id,
      Number(payable),
    );

    // Canonical earnings settlement (policy resolved at completion ended_at).
    const earningEventType =
      mode === "chat" ? EarningEventType.CHAT : EarningEventType.CALL;
    const referenceId = `consultation_${row.id}`;
    const { split, result, created } = await this.distributeEarnings.settle(
      {
        referenceId,
        eventType: earningEventType,
        grossAmount: Number(gross),
        currency: "INR",
        durationSeconds,
        durationMinutes: billableMinutes,
        providerProfileId: row.expert_id,
        clientProfileId: row.client_id,
        occurredAt: now,
      },
      tx,
    );

    const billingSnapshot: ConsultationBillingSnapshot = {
      earningSplitId: Number(split.id),
      policyId: result.policyId,
      policyCode: result.policyCode,
      policyVersion: result.policyVersion,
      currency: result.currency,
      billableSeconds: durationSeconds,
      billableMinutes,
      ratePerMinute: Number(round2(ratePerMinute)),
      grossAmount: result.grossAmount,
      platformEarning: result.platformEarning,
      gstOnPlatformFee: result.gstOnPlatformFee,
      providerEarning: result.providerEarning,
      sellerAgentEarning: result.sellerAgentEarning,
      buyerAgentEarning: result.buyerAgentEarning,
      matchedRuleIds: result.matchedRuleIds,
      allocations: result.allocations,
      calculatedAt: now.toISOString(),
    };

    const settlement = {
      rate_per_minute: round2(ratePerMinute),
      billable_seconds: durationSeconds,
      billable_minutes: round2(durationSeconds / 60),
      gross_earning: gross,
      platform_fee: result.platformEarning.toFixed(2),
      tax: result.gstOnPlatformFee.toFixed(2),
      net_payable: result.providerEarning.toFixed(2),
      earning_split_id: Number(split.id),
      settlement_snapshot: billingSnapshot,
      promotional_discount: discount,
      payable_amount: payable,
      wallet_deduction: round2(settle.deduction),
      consumed_promotional_seconds: promo.consumedSeconds,
      promotion_benefit_id: promo.benefitId,
    };

    await tx
      .insert(consultationBillings)
      .values({ consultation_id: row.id, ...settlement })
      .onConflictDoUpdate({
        target: consultationBillings.consultation_id,
        set: settlement,
      });

    // Atomic expert wallet credit inside the same Drizzle transaction.
    if (created && result.providerEarning > 0) {
      await creditWalletInTx(tx, {
        walletKey: "expert_id",
        profileId: row.expert_id,
        amount: result.providerEarning,
        purpose: TransactionPurpose.CONSULTATION,
        referenceId,
      });
    }

    return {
      clientRemainingBalance: settle.remainingBalance,
      summary: {
        status: "completed",
        reason: endReason,
        durationSeconds,
        durationMinutes: Number(settlement.billable_minutes),
        ratePerMinute: Number(settlement.rate_per_minute),
        grossAmount: Number(settlement.gross_earning),
        promotionalDiscount: Number(settlement.promotional_discount),
        consumedPromotionalSeconds: promo.consumedSeconds,
        isFree: promo.consumedSeconds > 0,
        freeMinutes: Math.round((promo.consumedSeconds / 60) * 100) / 100,
        amountDeducted: Number(settlement.wallet_deduction),
        payableAmount: Number(settlement.payable_amount),
        currency: "INR",
      },
    };
  }

  /**
   * Performs post-commit side effects: resets expert presence to `IDLE`, runs
   * mode-adapter Redis cleanup, and disbands the Agora RTC channel for voice/video.
   *
   * @param consultationId - Consultation primary key.
   * @param expertId - Expert profile id whose presence is reset.
   * @param mode - Consultation mode (`chat`, `voice`, or `video`).
   */
  private async runPostEndCleanup(
    consultationId: number,
    expertId: number,
    mode: ConsultationModeType,
  ): Promise<void> {
    await this.presence.setIdle(expertId);
    await this.getAdapter(mode).onEnd(consultationId);

    // Terminate the underlying Agora RTC channel server-side so a running
    // communication does not linger after the consultation ends.
    if (mode !== "chat") {
      void this.voiceService
        .disbandChannel(SOCKET_ROOMS.VOICE_SESSION(consultationId))
        .catch(() => undefined);
    }
  }

  /**
   * Emits the internal `consultation.ended` domain event and broadcasts
   * `consultation:ended` to the consultation room and both participant personal rooms.
   * Only the client payload includes `remainingBalance`.
   *
   * @param server - Socket.IO server instance (no-op for socket emits when absent).
   * @param row - Consultation database row.
   * @param payload - Base ended payload shared with consultation and expert rooms.
   * @param clientRemainingBalance - Client's available wallet balance after settlement.
   */
  private emitEndedEvents(
    server: Server | null | undefined,
    row: ConsultationRow,
    payload: ConsultationEndedPayload,
    clientRemainingBalance: number | null,
  ): void {
    this.eventEmitter.emit(CONSULTATION_ENDED_EVENT, payload);
    if (!server) return;

    const clientPayload: ConsultationEndedPayload = {
      ...payload,
      summary: {
        ...payload.summary!,
        ...(clientRemainingBalance !== null
          ? { remainingBalance: clientRemainingBalance }
          : {}),
      },
    };

    server
      .to(SOCKET_ROOMS.CONSULTATION(row.id))
      .emit(SOCKET_EVENTS.CONSULTATION.EVENTS.ENDED, payload);

    // Mirror ENDED to both personal rooms so each app hears the
    // termination even if its socket dropped the consultation-room
    // subscription (e.g. reconnect). Only client receives remainingBalance.
    server
      .to(SOCKET_ROOMS.CLIENT(row.client_id))
      .emit(SOCKET_EVENTS.CONSULTATION.EVENTS.ENDED, clientPayload);
    server
      .to(SOCKET_ROOMS.EXPERT(row.expert_id))
      .emit(SOCKET_EVENTS.CONSULTATION.EVENTS.ENDED, payload);
  }
}
