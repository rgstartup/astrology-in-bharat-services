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
 * Canonical profession catalog (`taxonomy.professions`).
 * Shared reference table for cross-domain use (experts, clients, merchants, content).
 * Slugs are unique identifiers for cross-domain references.
 */
export const professions = taxonomySchema.table(
  'professions',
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
  (table) => [uniqueIndex('UQ_taxonomy_professions_slug').on(table.slug)],
);

export const professionsRelations = relations(professions, ({ many }) => ({}));

export type ProfessionRow = typeof professions.$inferSelect;
export type NewProfessionRow = typeof professions.$inferInsert;