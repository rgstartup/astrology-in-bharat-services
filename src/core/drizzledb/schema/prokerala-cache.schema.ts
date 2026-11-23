import {
  pgTable,
  text,
  jsonb,
  timestamp,
} from 'drizzle-orm/pg-core';

/**
 * Drizzle schema table for Prokerala API response cache.
 * Replaces the legacy TypeORM `ProkeralaCacheEntity`.
 *
 * Cache key strategy: `prokerala:{endpoint}:{normalized-params}`
 * e.g. `prokerala:daily-horoscope:mesha-en-2026-01-01`
 *
 * `expires_at` is managed by the custom cache-manager store (TTL-based).
 * TypeORM `ProkeralaCacheEntity` is deleted once this table is live.
 */
export const prokeralaCache = pgTable('prokerala_cache', {
  cacheKey: text('cache_key').primaryKey(),
  data: jsonb('data').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export type ProkeralaCacheRow = typeof prokeralaCache.$inferSelect;
export type NewProkeralaCacheRow = typeof prokeralaCache.$inferInsert;
