import { Module } from '@nestjs/common';
import { SessionWorkspaceController } from './controllers/session-workspace.controller';
import { GetExpertSessionDossierUseCase } from './use-cases/get-expert-session-dossier.use-case';
import { UpsertConsultationNotesUseCase } from './use-cases/upsert-consultation-notes.use-case';
import { ManageTagsUseCase } from './use-cases/manage-tags.use-case';
import { ManageQuickQuestionsUseCase } from './use-cases/manage-quick-questions.use-case';

/**
 * Module providing expert consultation session dossier, notes/tags, and quick-questions APIs.
 */
@Module({
  controllers: [SessionWorkspaceController],
  providers: [
    GetExpertSessionDossierUseCase,
    UpsertConsultationNotesUseCase,
    ManageTagsUseCase,
    ManageQuickQuestionsUseCase,
  ],
  exports: [
    GetExpertSessionDossierUseCase,
    UpsertConsultationNotesUseCase,
    ManageTagsUseCase,
    ManageQuickQuestionsUseCase,
  ],
})
export class ExpertSessionWorkspaceModule {}
