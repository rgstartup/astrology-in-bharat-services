import { Injectable } from '@nestjs/common';
import type { IExpert } from '@/shared/types/access-token.payload';
import {
  ExpertOnboardingService,
  type OnboardingStatusPayload,
} from '../services/expert-onboarding.service';

@Injectable()
export class GetOnboardingStatusUseCase {
  constructor(
    private readonly expertOnboardingService: ExpertOnboardingService,
  ) {}

  async execute(expert: IExpert): Promise<OnboardingStatusPayload> {
    return this.expertOnboardingService.getStatus(Number(expert.sub));
  }
}
