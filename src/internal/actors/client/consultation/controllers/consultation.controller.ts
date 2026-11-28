import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ClientJwtAuthGuard } from '@/internal/actors/client/auth/guards/auth.guard';
import { CurrentClient } from '@/internal/actors/client/auth/decorators/current-client.decorator';
import { ApiResponse } from '@/shared/http/responses';
import { ClientConsultationService } from '../consultation.service';
import { GetConsultationSummaryUseCase } from '../use-cases/get-consultation-summary.use-case';
import {
  InitiateConsultationDto,
  InitiateConsultationResponseDto,
} from '../dto/initiate-consultation.dto';

@Controller({
  path: 'client/consultations',
  version: '1',
})
@UseGuards(ClientJwtAuthGuard)
export class ClientConsultationController {
  constructor(
    private readonly consultationService: ClientConsultationService,
    private readonly getConsultationSummaryUseCase: GetConsultationSummaryUseCase,
  ) {}

  /**
   * Single initiate endpoint for all consultation modes.
   *
   * Replaces `POST /v1/client/chat/initiate` and
   * `POST /v1/client/voice/initiate` (kept as deprecated aliases).
   *
   * @param clientId - ID of the requesting client (from JWT).
   * @param dto - Expert, mode (`chat` | `voice`), optional consultation ID.
   * @returns Initiate payload (consultation/session IDs, budget, request window).
   */
  @Post('initiate')
  async initiateConsultation(
    @CurrentClient('id') clientId: number,
    @Body() dto: InitiateConsultationDto,
  ): Promise<InitiateConsultationResponseDto> {
    return this.consultationService.initiateConsultation(
      clientId,
      dto.expert_id,
      dto.mode,
      dto?.consultation_id,
    );
  }

  /**
   * Retrieves the authoritative backend-generated billing and duration summary
   * for a client's consultation.
   *
   * @param id - Consultation ID.
   * @param clientId - ID of the requesting client (from JWT).
   * @returns Standard API envelope wrapping `ConsultationSessionSummary`.
   */
  @Get(':id/summary')
  @Header('Cache-Control', 'no-store')
  async getSummary(
    @Param('id', ParseIntPipe) id: number,
    @CurrentClient('id') clientId: number,
  ) {
    const summary = await this.getConsultationSummaryUseCase.execute(
      id,
      clientId,
    );
    return ApiResponse.ok(summary);
  }
}
