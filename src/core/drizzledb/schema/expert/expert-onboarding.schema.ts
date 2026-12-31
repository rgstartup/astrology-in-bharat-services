import {
  integer,
  jsonb,
  pgSchema,
  serial,
  timestamp,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';
import { expertAccounts } from './expert-account.schema';

const expertSchema = pgSchema('expert');

export const expertOnboardingStatusEnum = expertSchema.enum(
  'onboarding_status',
  ['pending', 'in_progress', 'completed'],
);

export type ExpertOnboardingStatus =
  (typeof expertOnboardingStatusEnum.enumValues)[number];

export type OnboardingTaskKey =
  | 'setup_profile'
  | 'consultation_pricing'
  | 'payout_account'
  | 'expert_documents';

export type OnboardingTaskStatus = 'pending' | 'completed';

export interface OnboardingTaskState {
  status: OnboardingTaskStatus;
  required: boolean;
  completed_at: string | null;
}

export type ExpertOnboardingTasks = Record<
  OnboardingTaskKey,
  OnboardingTaskState
>;

export const DEFAULT_EXPERT_ONBOARDING_TASKS: ExpertOnboardingTasks = {
  setup_profile: {
    status: 'pending',
    required: true,
    completed_at: null,
  },
  consultation_pricing: {
    status: 'pending',
    required: true,
    completed_at: null,
  },
  payout_account: {
    status: 'pending',
    required: true,
    completed_at: null,
  },
  expert_documents: {
    status: 'pending',
    required: false,
    completed_at: null,
  },
};

export const expertOnboarding = expertSchema.table('expert_onboarding', {
  id: serial('id').primaryKey(),
  expert_id: integer('expert_id')
    .notNull()
    .unique()
    .references(() => expertAccounts.id, { onDelete: 'cascade' }),
  status: expertOnboardingStatusEnum('status').notNull().default('pending'),
  tasks: jsonb('tasks')
    .$type<ExpertOnboardingTasks>()
    .notNull()
    .default(DEFAULT_EXPERT_ONBOARDING_TASKS),
  completed_at: timestamp('completed_at', { withTimezone: true }),
  created_at: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updated_at: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const expertOnboardingRelations = relations(
  expertOnboarding,
  ({ one }) => ({
    expert: one(expertAccounts, {
      fields: [expertOnboarding.expert_id],
      references: [expertAccounts.id],
    }),
  }),
);

export type ExpertOnboardingRow = typeof expertOnboarding.$inferSelect;
export type NewExpertOnboardingRow = typeof expertOnboarding.$inferInsert;
