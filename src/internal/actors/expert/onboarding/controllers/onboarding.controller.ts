import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  DEFAULT_EXPERT_ONBOARDING_TASKS,
  type OnboardingTaskKey,
} from '@/core/drizzledb/schema';
import { ExpertJwtAuthGuard } from '../../auth/guards/auth.guard';
import { CurrentExpert } from '../../auth/decorators/current-expert.decorator';
import { type IExpert } from '../../../../../shared/types/access-token.payload';
import { CompleteOnboardingUseCase } from '../use-cases/complete-onboarding.usecase';
import { GetOnboardingStatusUseCase } from '../use-cases/get-onboarding-status.usecase';
import { ExpertOnboardingService } from '../services/expert-onboarding.service';
import { UpdateOnboardingTaskDto } from '../dto/update-onboarding-task.dto';

const VALID_TASK_KEYS = new Set<string>(
  Object.keys(DEFAULT_EXPERT_ONBOARDING_TASKS),
);

@Controller({
  path: 'expert/onboarding',
  version: '1',
})
@UseGuards(ExpertJwtAuthGuard)
export class OnboardingController {
  constructor(
    private readonly completeOnboardingUseCase: CompleteOnboardingUseCase,
    private readonly getOnboardingStatusUseCase: GetOnboardingStatusUseCase,
    private readonly expertOnboardingService: ExpertOnboardingService,
  ) {}

  @Get('status')
  async status(@CurrentExpert() expert: IExpert) {
    return this.getOnboardingStatusUseCase.execute(expert);
  }

  @Patch('tasks/:taskKey')
  async updateTask(
    @CurrentExpert() expert: IExpert,
    @Param('taskKey') taskKey: string,
    @Body() dto: UpdateOnboardingTaskDto,
  ) {
    if (!VALID_TASK_KEYS.has(taskKey)) {
      throw new BadRequestException(`Unknown onboarding task key: ${taskKey}`);
    }
    return this.expertOnboardingService.setTaskStatus(
      Number(expert.sub),
      taskKey as OnboardingTaskKey,
      dto.status,
    );
  }

  /** Marks legacy onboarding timestamp — kept for wizard compatibility. */
  @Post('complete')
  async complete(@CurrentExpert() expert: IExpert) {
    await this.completeOnboardingUseCase.execute(expert);
    return { ok: true };
  }
}
