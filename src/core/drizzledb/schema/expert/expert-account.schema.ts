import {
  boolean,
  doublePrecision,
  integer,
  json,
  numeric,
  pgEnum,
  pgSchema,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { users } from '../users/users.schema';
import { AvailabilityMode } from '@/core/enums/availability-mode.enum';

const expertSchema = pgSchema('expert');

/**
 * Drizzle mirror of `ExpertAccount` (`expert.account` TypeORM entity).
 * Source: src/internal/domains/expert/account/entities/account.entity.ts
 */
export const expertAccounts = expertSchema.table('account', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id')
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  uid: text('uid').unique(),
  is_blocked: boolean('is_blocked').notNull().default(false),
  first_name: varchar('first_name', { length: 255 }),
  last_name: varchar('last_name', { length: 255 }),
  name: varchar('name', { length: 255 }),
  email: varchar('email', { length: 255 }),
  /** @deprecated Use `avatar_id` + media relation instead. */
  avatar: text('avatar'),
  avatar_id: integer('avatar_id'),
  phone: text('phone'),
  gender: text('gender').notNull().default('male'),
  date_of_birth: timestamp('date_of_birth', { withTimezone: true }),
  specialization: text('specialization'),
  bio: text('bio'),
  about: text('about'),
  languages: text('languages'),
  experience_in_years: integer('experience_in_years').notNull().default(0),
  total_likes: integer('total_likes').notNull().default(0),
  total_reviews: integer('total_reviews').notNull().default(0),
  rating: doublePrecision('rating').notNull().default(0),
  rejection_reason: text('rejection_reason'),
  consultation_count: integer('consultation_count').notNull().default(0),
  phone_number: text('phone_number'),
  /** @deprecated Retained for backward compatibility. */
  price: doublePrecision('price'),
  /** @deprecated Retained for backward compatibility. */
  chat_price: doublePrecision('chat_price'),
  /** @deprecated Retained for backward compatibility. */
  call_price: doublePrecision('call_price'),
  /** @deprecated Retained for backward compatibility. */
  video_call_price: doublePrecision('video_call_price'),
  /** @deprecated Retained for backward compatibility. */
  report_price: doublePrecision('report_price'),
  /** @deprecated Retained for backward compatibility. */
  horoscope_price: doublePrecision('horoscope_price'),
  custom_services: json('custom_services').$type<
    Record<string, unknown>[] | null
  >(),
  bank_details: text('bank_details'),
  documents: json('documents').$type<Record<string, unknown>[] | null>(),
  gallery: text('gallery'),
  videos: text('videos'),
  certificates: text('certificates'),
  /** @deprecated Use `intro_video_id` + media relation instead. */
  video: text('video'),
  intro_video: text('intro_video'),
  intro_video_id: integer('intro_video_id'),
  detailed_experience: json('detailed_experience').$type<
    Record<string, unknown>[] | null
  >(),

  /** @deprecated Use `availability_mode` instead. */
  is_available: boolean('is_available').notNull().default(false),
  availability_mode: varchar('availability_mode', { length: 20 })
    .$type<AvailabilityMode>()
    .notNull()
    .default(AvailabilityMode.AVAILABLE),
  last_seen_at: timestamp('last_seen_at', { withTimezone: true }),
  about_me: text('about_me'),
  /** Consolidated metadata: consultation_topics, professions, specializations (slug arrays). */
  metadata: json('metadata')
    .$type<{
      consultation_topics?: string[];
      professions?: string[];
      specializations?: string[];
      primary_profession?: string;
    } | null>()
    .default({}),
  /** Set when the expert finishes (or skips) the post-registration onboarding wizard. */
  onboarding_completed_at: timestamp('onboarding_completed_at', {
    withTimezone: true,
  }),
  total_earning: numeric('total_earning', { precision: 10, scale: 2 })
    .notNull()
    .default('0'),
  razorpay_contact_id: text('razorpay_contact_id'),
  agent_commission_rate: doublePrecision('agent_commission_rate'),
  created_at: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const expertAccountsRelations = relations(expertAccounts, ({ one }) => ({
  user: one(users, {
    fields: [expertAccounts.user_id],
    references: [users.id],
  }),
}));

export type ExpertAccountRow = typeof expertAccounts.$inferSelect;
export type NewExpertAccountRow = typeof expertAccounts.$inferInsert;
