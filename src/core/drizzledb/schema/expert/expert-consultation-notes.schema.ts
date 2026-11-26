import {
  integer,
  jsonb,
  pgSchema,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { expertAccounts } from './expert-account.schema';
import { consultations } from '../consultation/consultation/consultation.schema';
import { clientAccounts } from '../client/client-account.schema';

const expertSchema = pgSchema('expert');

export interface ConsultationNoteEntry {
  id: string;
  text: string;
  createdAt: string;
}

/**
 * Astrologer private notes, timestamped entries, and lowercased tag strings per consultation
 * (`expert.expert_consultation_notes`).
 */
export const expertConsultationNotes = expertSchema.table(
  'expert_consultation_notes',
  {
    id: serial('id').primaryKey(),
    consultation_id: integer('consultation_id')
      .notNull()
      .references(() => consultations.id, { onDelete: 'cascade' }),
    expert_id: integer('expert_id')
      .notNull()
      .references(() => expertAccounts.id, { onDelete: 'cascade' }),
    client_id: integer('client_id')
      .notNull()
      .references(() => clientAccounts.id, { onDelete: 'cascade' }),
    note: text('note').notNull().default(''),
    entries: jsonb('entries').$type<ConsultationNoteEntry[]>().notNull().default([]),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    created_at: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('UQ_expert_consultation_notes_consult_expert').on(
      table.consultation_id,
      table.expert_id,
    ),
  ],
);

export const expertConsultationNotesRelations = relations(
  expertConsultationNotes,
  ({ one }) => ({
    consultation: one(consultations, {
      fields: [expertConsultationNotes.consultation_id],
      references: [consultations.id],
    }),
    expert: one(expertAccounts, {
      fields: [expertConsultationNotes.expert_id],
      references: [expertAccounts.id],
    }),
    client: one(clientAccounts, {
      fields: [expertConsultationNotes.client_id],
      references: [clientAccounts.id],
    }),
  }),
);

export type ExpertConsultationNoteRow = typeof expertConsultationNotes.$inferSelect;
export type NewExpertConsultationNoteRow = typeof expertConsultationNotes.$inferInsert;
