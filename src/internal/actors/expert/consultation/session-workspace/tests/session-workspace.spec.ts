import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { normalizeTags, UpsertConsultationNotesUseCase } from '../use-cases/upsert-consultation-notes.use-case';
import { ManageTagsUseCase } from '../use-cases/manage-tags.use-case';
import { ManageQuickQuestionsUseCase } from '../use-cases/manage-quick-questions.use-case';
import { GetExpertSessionDossierUseCase } from '../use-cases/get-expert-session-dossier.use-case';

describe('SessionWorkspace', () => {
  it('normalizeTags lowercases, trims, and deduplicates tags', () => {
    expect(normalizeTags([' Career ', 'career', 'VASTU', '', '  '])).toEqual([
      'career',
      'vastu',
    ]);
  });

  it('ManageTagsUseCase rejects empty tag names', async () => {
    const useCase = new ManageTagsUseCase({} as never);
    await expect(useCase.create('   ')).rejects.toThrow(BadRequestException);
  });

  it('ManageQuickQuestionsUseCase rejects empty questions', async () => {
    const useCase = new ManageQuickQuestionsUseCase({} as never);
    await expect(useCase.add(7, '   ')).rejects.toThrow(BadRequestException);
  });

  it('GetExpertSessionDossierUseCase throws NotFoundException when consultation is missing', async () => {
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn().mockResolvedValue([]),
          })),
        })),
      })),
    };
    const useCase = new GetExpertSessionDossierUseCase(db as never);
    await expect(useCase.execute(999, 7)).rejects.toThrow(NotFoundException);
  });

  it('UpsertConsultationNotesUseCase throws ForbiddenException when expert does not own consultation', async () => {
    const db = {
      select: vi.fn(() => ({
        from: vi.fn(() => ({
          where: vi.fn(() => ({
            limit: vi.fn().mockResolvedValue([{ id: 1, client_id: 2, expert_id: 99 }]),
          })),
        })),
      })),
    };
    const useCase = new UpsertConsultationNotesUseCase(db as never);
    await expect(useCase.execute(1, 7, 'note', ['Career'])).rejects.toThrow(
      ForbiddenException,
    );
  });
});
