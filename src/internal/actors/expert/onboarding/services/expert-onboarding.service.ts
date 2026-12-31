import { Inject, Injectable } from "@nestjs/common";
import { eq } from "drizzle-orm";
import { DRIZZLE } from "@/core/drizzledb/drizzle.constants";
import type { DrizzleDb } from "@/core/drizzledb/drizzle.types";
import {
  DEFAULT_EXPERT_ONBOARDING_TASKS,
  expertOnboarding,
  type ExpertOnboardingRow,
  type ExpertOnboardingStatus,
  type ExpertOnboardingTasks,
  type OnboardingTaskKey,
  type OnboardingTaskStatus,
} from "@/core/drizzledb/schema";

export interface OnboardingStatusPayload {
  id: number;
  expert_id: number;
  status: ExpertOnboardingStatus;
  tasks: ExpertOnboardingTasks;
  completed_at: string | null;
  onboarding_completed: boolean;
  onboarding_completed_at: string | null;
}

type DbExecutor = Pick<DrizzleDb, "insert" | "select" | "update">;

export function cloneDefaultOnboardingTasks(): ExpertOnboardingTasks {
  return {
    setup_profile: { ...DEFAULT_EXPERT_ONBOARDING_TASKS.setup_profile },
    consultation_pricing: {
      ...DEFAULT_EXPERT_ONBOARDING_TASKS.consultation_pricing,
    },
    payout_account: { ...DEFAULT_EXPERT_ONBOARDING_TASKS.payout_account },
    expert_documents: { ...DEFAULT_EXPERT_ONBOARDING_TASKS.expert_documents },
  };
}

export function mergeOnboardingTasks(
  rawTasks: Partial<ExpertOnboardingTasks> | null | undefined,
): ExpertOnboardingTasks {
  const defaults = cloneDefaultOnboardingTasks();
  if (!rawTasks) return defaults;

  for (const key of Object.keys(defaults) as OnboardingTaskKey[]) {
    const incoming = rawTasks[key];
    if (incoming) {
      defaults[key] = {
        status: incoming.status === "completed" ? "completed" : "pending",
        required: defaults[key].required,
        completed_at: incoming.completed_at ?? null,
      };
    }
  }

  return defaults;
}

export function deriveOnboardingStatus(
  tasks: ExpertOnboardingTasks,
  previousCompletedAt: Date | null,
  now: Date = new Date(),
): { status: ExpertOnboardingStatus; completed_at: Date | null } {
  const states = Object.values(tasks);
  const allRequiredDone = states
    .filter((task) => task.required)
    .every((task) => task.status === "completed");

  if (allRequiredDone) {
    return {
      status: "completed",
      completed_at: previousCompletedAt ?? now,
    };
  }

  const anyDone = states.some((task) => task.status === "completed");
  return {
    status: anyDone ? "in_progress" : "pending",
    completed_at: null,
  };
}

@Injectable()
export class ExpertOnboardingService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async ensureRecord(
    expertId: number,
    executor: DbExecutor = this.db,
  ): Promise<ExpertOnboardingRow> {
    await executor
      .insert(expertOnboarding)
      .values({
        expert_id: expertId,
        status: "pending",
        tasks: cloneDefaultOnboardingTasks(),
      })
      .onConflictDoNothing({ target: expertOnboarding.expert_id });

    const [row] = await executor
      .select()
      .from(expertOnboarding)
      .where(eq(expertOnboarding.expert_id, expertId))
      .limit(1);

    if (!row) {
      throw new Error(
        `Failed to load or create expert_onboarding for expert_id=${expertId}`,
      );
    }

    return row;
  }

  async getStatus(expertId: number): Promise<OnboardingStatusPayload> {
    const row = await this.ensureRecord(expertId);
    const tasks = mergeOnboardingTasks(row.tasks);
    const completedAt = row.completed_at
      ? row.completed_at.toISOString()
      : null;

    return {
      id: row.id,
      expert_id: row.expert_id,
      status: row.status,
      tasks,
      completed_at: completedAt,
      onboarding_completed: row.status === "completed",
      onboarding_completed_at: completedAt,
    };
  }

  async setTaskStatus(
    expertId: number,
    taskKey: OnboardingTaskKey,
    taskStatus: OnboardingTaskStatus,
    executor: DbExecutor = this.db,
  ): Promise<OnboardingStatusPayload> {
    const row = await this.ensureRecord(expertId, executor);
    const tasks = mergeOnboardingTasks(row.tasks);
    const now = new Date();

    tasks[taskKey] = {
      ...tasks[taskKey],
      status: taskStatus,
      completed_at:
        taskStatus === "completed"
          ? (tasks[taskKey].completed_at ?? now.toISOString())
          : null,
    };

    const derived = deriveOnboardingStatus(tasks, row.completed_at, now);

    const [updated] = await executor
      .update(expertOnboarding)
      .set({
        tasks,
        status: derived.status,
        completed_at: derived.completed_at,
        updated_at: now,
      })
      .where(eq(expertOnboarding.id, row.id))
      .returning();

    const finalRow = updated ?? row;
    const completedAt = finalRow.completed_at
      ? finalRow.completed_at.toISOString()
      : null;

    return {
      id: finalRow.id,
      expert_id: finalRow.expert_id,
      status: finalRow.status,
      tasks,
      completed_at: completedAt,
      onboarding_completed: finalRow.status === "completed",
      onboarding_completed_at: completedAt,
    };
  }
}
