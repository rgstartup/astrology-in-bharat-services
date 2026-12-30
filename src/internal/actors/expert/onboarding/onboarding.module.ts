import { Module } from '@nestjs/common';
import { OnboardingController } from './controllers/onboarding.controller';
import { CompleteOnboardingUseCase } from './use-cases/complete-onboarding.usecase';
import { GetOnboardingStatusUseCase } from './use-cases/get-onboarding-status.usecase';
import { ExpertOnboardingService } from './services/expert-onboarding.service';
import { ExpertAuthModule } from '../auth/auth.module';

@Module({
  imports: [ExpertAuthModule],
  controllers: [OnboardingController],
  providers: [
    ExpertOnboardingService,
    CompleteOnboardingUseCase,
    GetOnboardingStatusUseCase,
  ],
  exports: [ExpertOnboardingService],
})
export class OnboardingModule {}
