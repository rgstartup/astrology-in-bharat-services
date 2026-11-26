import {
  boolean,
  integer,
  pgSchema,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

const taxonomySchema = pgSchema('taxonomy');

/**
 * Shared quick questions catalog (`taxonomy.quick_questions`).
 * Experts link questions via `expert.expert_quick_questions`.
 */
export const quickQuestions = taxonomySchema.table(
  'quick_questions',
  {
    id: serial('id').primaryKey(),
    question: text('question').notNull(),
    created_by_expert_id: integer('created_by_expert_id'),
    is_active: boolean('is_active').notNull().default(true),
    created_at: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex('UQ_taxonomy_quick_questions_question').on(table.question)],
);

export type QuickQuestionRow = typeof quickQuestions.$inferSelect;
export type NewQuickQuestionRow = typeof quickQuestions.$inferInsert;
