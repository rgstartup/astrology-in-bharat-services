import {
  boolean,
  integer,
  pgSchema,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

const taxonomySchema = pgSchema('taxonomy');

/**
 * Canonical consultation topics catalog (`taxonomy.consultation_topics`).
 * Shared reference table for cross-domain use (consultations, experts, clients).
 * Slugs are unique identifiers for cross-domain references.
 *
 * Replaces deprecated `consultations.consultation_topic`.
 */
export const consultationTopics = taxonomySchema.table(
  'consultation_topics',
  {
    id: serial('id').primaryKey(),
    title: text('title').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description'),
    icon: text('icon'),
    is_active: boolean('is_active').notNull().default(true),
    sort_order: integer('sort_order').notNull().default(0),
    created_at: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updated_at: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('UQ_taxonomy_consultation_topics_slug').on(table.slug),
  ],
);

export const consultationTopicsRelations = relations(consultationTopics, ({ many }) => ({}));

export type ConsultationTopicRow = typeof consultationTopics.$inferSelect;
export type NewConsultationTopicRow = typeof consultationTopics.$inferInsert;