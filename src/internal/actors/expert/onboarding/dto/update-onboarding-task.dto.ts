import { IsIn } from 'class-validator';
import type { OnboardingTaskStatus } from '@/core/drizzledb/schema';

export class UpdateOnboardingTaskDto {
  @IsIn(['pending', 'completed'])
  status!: OnboardingTaskStatus;
}
