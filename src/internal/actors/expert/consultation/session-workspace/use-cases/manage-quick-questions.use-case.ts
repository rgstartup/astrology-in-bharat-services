import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { and, asc, eq } from 'drizzle-orm';
import { DRIZZLE } from '@/core/drizzledb/drizzle.constants';
import type { DrizzleDb } from '@/core/drizzledb/drizzle.types';
import {
  expertQuickQuestions,
  quickQuestions,
} from '@/core/drizzledb/schema';

export interface QuickQuestionItem {
  id: number;
  question: string;
  sortOrder: number;
}

/**
 * Manages `taxonomy.quick_questions` and `expert.expert_quick_questions` relations.
 */
@Injectable()
export class ManageQuickQuestionsUseCase {
  constructor(
    @Inject(DRIZZLE)
    private readonly db: DrizzleDb,
  ) {}

  /**
   * Lists quick questions linked to the authenticated expert.
   *
   * @param expertId - Authenticated expert account ID.
   * @returns Ordered list of quick questions.
   */
  async list(expertId: number): Promise<QuickQuestionItem[]> {
    return this.db
      .select({
        id: quickQuestions.id,
        question: quickQuestions.question,
        sortOrder: expertQuickQuestions.sort_order,
      })
      .from(expertQuickQuestions)
      .innerJoin(
        quickQuestions,
        eq(expertQuickQuestions.quick_question_id, quickQuestions.id),
      )
      .where(
        and(
          eq(expertQuickQuestions.expert_id, expertId),
          eq(quickQuestions.is_active, true),
        ),
      )
      .orderBy(asc(expertQuickQuestions.sort_order), asc(quickQuestions.id));
  }

  /**
   * Adds a question to `taxonomy.quick_questions` (or reuses existing) and links it
   * to the expert in `expert.expert_quick_questions`.
   *
   * @param expertId - Authenticated expert account ID.
   * @param rawQuestion - Question text.
   * @returns Linked quick question item.
   * @throws BadRequestException When the trimmed question text is empty.
   */
  async add(expertId: number, rawQuestion: string): Promise<QuickQuestionItem> {
    const question = rawQuestion.trim();
    if (!question) {
      throw new BadRequestException('Quick question cannot be empty');
    }

    return this.db.transaction(async (tx) => {
      await tx
        .insert(quickQuestions)
        .values({
          question,
          created_by_expert_id: expertId,
        })
        .onConflictDoNothing();

      const [qq] = await tx
        .select({ id: quickQuestions.id, question: quickQuestions.question })
        .from(quickQuestions)
        .where(eq(quickQuestions.question, question))
        .limit(1);

      await tx
        .insert(expertQuickQuestions)
        .values({
          expert_id: expertId,
          quick_question_id: qq!.id,
        })
        .onConflictDoNothing();

      return {
        id: qq!.id,
        question: qq!.question,
        sortOrder: 0,
      };
    });
  }

  /**
   * Unlinks a quick question from the expert in `expert.expert_quick_questions`.
   *
   * @param expertId - Authenticated expert account ID.
   * @param quickQuestionId - Quick question ID to unlink.
   * @returns True when removed or already unlinked.
   */
  async remove(expertId: number, quickQuestionId: number): Promise<boolean> {
    await this.db
      .delete(expertQuickQuestions)
      .where(
        and(
          eq(expertQuickQuestions.expert_id, expertId),
          eq(expertQuickQuestions.quick_question_id, quickQuestionId),
        ),
      );
    return true;
  }
}
