import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ExpertJwtAuthGuard } from '@/internal/actors/expert/auth/guards/auth.guard';
import { CurrentExpert } from '@/internal/actors/expert/auth/decorators/current-expert.decorator';
import { ApiResponse } from '@/shared/http/responses';
import type { IExpert } from '@/shared/types/access-token.payload';
import {
  CreateQuickQuestionDto,
  CreateTagDto,
  UpsertConsultationNotesDto,
} from '../dto/session-workspace.dto';
import { GetExpertSessionDossierUseCase } from '../use-cases/get-expert-session-dossier.use-case';
import { UpsertConsultationNotesUseCase } from '../use-cases/upsert-consultation-notes.use-case';
import { ManageTagsUseCase } from '../use-cases/manage-tags.use-case';
import { ManageQuickQuestionsUseCase } from '../use-cases/manage-quick-questions.use-case';

/**
 * Expert session workspace REST endpoints:
 * - Client Vedic dossier + favorite topics + saved notes
 * - Consultation notes & lowercased tags upsert
 * - Taxonomy tags catalog (list/create)
 * - Expert quick questions (list/add/unlink)
 */
@Controller({
  path: 'expert',
  version: '1',
})
@UseGuards(ExpertJwtAuthGuard)
export class SessionWorkspaceController {
  constructor(
    private readonly getDossier: GetExpertSessionDossierUseCase,
    private readonly upsertNotes: UpsertConsultationNotesUseCase,
    private readonly manageTags: ManageTagsUseCase,
    private readonly manageQuickQuestions: ManageQuickQuestionsUseCase,
  ) {}

  /**
   * Retrieves client Vedic dossier, favorite topics, and saved notes for a consultation.
   *
   * @param consultationId - Consultation ID.
   * @param expert - Authenticated expert token payload.
   * @returns Standard API response wrapping `ExpertSessionDossier`.
   */
  @Get('consultations/:id/dossier')
  @Header('Cache-Control', 'no-store')
  async getSessionDossier(
    @Param('id', ParseIntPipe) consultationId: number,
    @CurrentExpert() expert: IExpert,
  ) {
    const data = await this.getDossier.execute(
      consultationId,
      Number(expert.sub),
    );
    return ApiResponse.ok(data);
  }

  /**
   * Upserts astrologer consultation notes and lowercased tags for a consultation.
   *
   * @param consultationId - Consultation ID.
   * @param expert - Authenticated expert token payload.
   * @param dto - Note text and tag strings.
   * @returns Standard API response wrapping saved note, normalized tags, and timestamp.
   */
  @Put('consultations/:id/notes')
  async saveNotes(
    @Param('id', ParseIntPipe) consultationId: number,
    @CurrentExpert() expert: IExpert,
    @Body() dto: UpsertConsultationNotesDto,
  ) {
    const data = await this.upsertNotes.execute(
      consultationId,
      Number(expert.sub),
      dto.note,
      dto.tags,
      dto.entries,
    );
    return ApiResponse.ok(data);
  }

  /**
   * Lists canonical lowercased tags from `taxonomy.tags`.
   *
   * @param q - Optional search filter.
   * @returns Standard API response wrapping tag list.
   */
  @Get('tags')
  @Header('Cache-Control', 'no-store')
  async listTags(@Query('q') q?: string) {
    const data = await this.manageTags.list(q);
    return ApiResponse.ok(data);
  }

  /**
   * Creates or returns an existing lowercased tag in `taxonomy.tags`.
   *
   * @param dto - Tag name payload.
   * @returns Standard API response wrapping canonical tag item.
   */
  @Post('tags')
  async createTag(@Body() dto: CreateTagDto) {
    const data = await this.manageTags.create(dto.name);
    return ApiResponse.ok(data);
  }

  /**
   * Lists quick questions linked to the authenticated expert.
   *
   * @param expert - Authenticated expert token payload.
   * @returns Standard API response wrapping ordered quick questions.
   */
  @Get('quick-questions')
  @Header('Cache-Control', 'no-store')
  async listQuickQuestions(@CurrentExpert() expert: IExpert) {
    const data = await this.manageQuickQuestions.list(Number(expert.sub));
    return ApiResponse.ok(data);
  }

  /**
   * Adds a quick question to `taxonomy.quick_questions` and links it to the expert.
   *
   * @param expert - Authenticated expert token payload.
   * @param dto - Quick question text payload.
   * @returns Standard API response wrapping linked quick question.
   */
  @Post('quick-questions')
  async addQuickQuestion(
    @CurrentExpert() expert: IExpert,
    @Body() dto: CreateQuickQuestionDto,
  ) {
    const data = await this.manageQuickQuestions.add(
      Number(expert.sub),
      dto.question,
    );
    return ApiResponse.ok(data);
  }

  /**
   * Unlinks a quick question from the authenticated expert.
   *
   * @param id - Quick question ID.
   * @param expert - Authenticated expert token payload.
   * @returns Standard API response wrapping boolean result.
   */
  @Delete('quick-questions/:id')
  async removeQuickQuestion(
    @Param('id', ParseIntPipe) id: number,
    @CurrentExpert() expert: IExpert,
  ) {
    const data = await this.manageQuickQuestions.remove(Number(expert.sub), id);
    return ApiResponse.ok(data);
  }
}
