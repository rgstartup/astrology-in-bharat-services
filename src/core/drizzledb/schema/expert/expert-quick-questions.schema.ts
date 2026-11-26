import {
  integer,
  pgSchema,
  serial,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { expertAccounts } from './expert-account.schema';
import { quickQuestions } from '../taxonomy/quick-questions.schema';

const expertSchema = pgSchema('expert');

/**
 * Relation table linking experts to `taxonomy.quick_questions` (`expert.expert_quick_questions`).
 */
export const expertQuickQuestions = expertSchema.table(
  'expert_quick_questions',
  {
    id: serial('id').primaryKey(),
    expert_id: integer('expert_id')
      .notNull()
      .references(() => expertAccounts.id, { onDelete: 'cascade' }),
    quick_question_id: integer('quick_question_id')
      .notNull()
      .references(() => quickQuestions.id, { onDelete: 'cascade' }),
    sort_order: integer('sort_order').notNull().default(0),
    created_at: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('UQ_expert_quick_questions').on(
      table.expert_id,
      table.quick_question_id,
    ),
  ],
);

export const expertQuickQuestionsRelations = relations(
  expertQuickQuestions,
  ({ one }) => ({
    expert: one(expertAccounts, {
      fields: [expertQuickQuestions.expert_id],
      references: [expertAccounts.id],
    }),
    quickQuestion: one(quickQuestions, {
      fields: [expertQuickQuestions.quick_question_id],
      references: [quickQuestions.id],
    }),
  }),
);

export type ExpertQuickQuestionRow = typeof expertQuickQuestions.$inferSelect;
export type NewExpertQuickQuestionRow = typeof expertQuickQuestions.$inferInsert;
