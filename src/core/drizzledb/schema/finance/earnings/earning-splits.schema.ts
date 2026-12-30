import {
  bigserial,
  integer,
  jsonb,
  numeric,
  pgSchema,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { EarningEventType } from '@/internal/finance/earnings/enum';
import { earningEventTypeEnum } from './earning-enums.schema';
import { earningPolicies } from './earning-policies.schema';
import type { CanonicalSettlementResult } from '@/internal/finance/earnings/settlement.types';

const financeSchema = pgSchema('finance');

/**
 * Drizzle mirror of `EarningSplit` (`finance.earning_splits` TypeORM entity).
 * Source: src/internal/finance/earnings/entities/earning-split.entity.ts
 */
export const earningSplits = financeSchema.table(
  'earning_splits',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    reference_id: varchar('reference_id', { length: 100 }).notNull(),
    reference_type: earningEventTypeEnum('reference_type')
      .notNull()
      .default(EarningEventType.CALL),
    currency: varchar('currency', { length: 3 }).notNull().default('INR'),
    gross_amount: numeric('gross_amount', { precision: 12, scale: 2 }).notNull(),
    platform_earning: numeric('platform_earning', { precision: 12, scale: 2 })
      .notNull()
      .default('0'),
    gst_on_platform_fee: numeric('gst_on_platform_fee', {
      precision: 12,
      scale: 2,
    })
      .notNull()
      .default('0'),
    provider_earning: numeric('provider_earning', {
      precision: 12,
      scale: 2,
    }).notNull(),

    seller_agent_earning: numeric('seller_agent_earning', {
      precision: 12,
      scale: 2,
    })
      .notNull()
      .default('0'),
    buyer_agent_earning: numeric('buyer_agent_earning', {
      precision: 12,
      scale: 2,
    })
      .notNull()
      .default('0'),
    client_profile_id: integer('client_profile_id'),
    provider_profile_id: integer('provider_profile_id'),
    seller_agent_profile_id: integer('seller_agent_profile_id'),
    buyer_agent_profile_id: integer('buyer_agent_profile_id'),
    policy_id: integer('policy_id').references(() => earningPolicies.id, {
      onDelete: 'set null',
    }),
    policy_version: integer('policy_version'),
    settlement_result: jsonb('settlement_result').$type<CanonicalSettlementResult | null>(),
    created_at: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('earning_splits_ref_type_ref_id_uidx').on(
      t.reference_type,
      t.reference_id,
    ),
  ],
);

export const earningSplitsRelations = relations(earningSplits, ({ one }) => ({
  policy: one(earningPolicies, {
    fields: [earningSplits.policy_id],
    references: [earningPolicies.id],
  }),
}));

export type EarningSplitRow = typeof earningSplits.$inferSelect;
export type NewEarningSplitRow = typeof earningSplits.$inferInsert;
