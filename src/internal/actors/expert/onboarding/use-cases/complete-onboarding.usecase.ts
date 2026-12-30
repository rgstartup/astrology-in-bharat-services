import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import { expertAccounts } from '@/core/drizzledb/schema';
import type { IExpert } from '@/shared/types/access-token.payload';
import { ExpertOnboardingService } from '../services/expert-onboarding.service';

@Injectable()
export class CompleteOnboardingUseCase {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDb,
    private readonly expertOnboardingService: ExpertOnboardingService,
  ) {}

  /** Idempotent: ensures onboarding record exists and preserves legacy timestamp. */
  async execute(expert: IExpert): Promise<void> {
    const expertId = Number(expert.sub);
    await this.expertOnboardingService.ensureRecord(expertId);
    await this.db
      .update(expertAccounts)
      .set({ onboarding_completed_at: new Date(), updated_at: new Date() })
      .where(
        and(
          eq(expertAccounts.id, expertId),
          isNull(expertAccounts.onboarding_completed_at),
        ),
      );
  }
}
