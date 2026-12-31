import { describe, expect, it } from 'vitest';
import {
  cloneDefaultOnboardingTasks,
  deriveOnboardingStatus,
  mergeOnboardingTasks,
} from '../services/expert-onboarding.service';

describe('ExpertOnboardingService helpers', () => {
  it('starts pending when no tasks are completed', () => {
    const tasks = cloneDefaultOnboardingTasks();
    const result = deriveOnboardingStatus(tasks, null);

    expect(result.status).toBe('pending');
    expect(result.completed_at).toBeNull();
  });

  it('sets in_progress when some required tasks are completed', () => {
    const tasks = cloneDefaultOnboardingTasks();
    tasks.setup_profile.status = 'completed';
    tasks.setup_profile.completed_at = '2026-12-31T10:00:00.000Z';

    const result = deriveOnboardingStatus(tasks, null);

    expect(result.status).toBe('in_progress');
    expect(result.completed_at).toBeNull();
  });

  it('sets completed when all required tasks are done even if optional task is pending', () => {
    const now = new Date('2026-12-31T12:00:00.000Z');
    const tasks = cloneDefaultOnboardingTasks();
    tasks.setup_profile.status = 'completed';
    tasks.consultation_pricing.status = 'completed';
    tasks.payout_account.status = 'completed';

    const result = deriveOnboardingStatus(tasks, null, now);

    expect(result.status).toBe('completed');
    expect(result.completed_at).toEqual(now);
  });

  it('sets in_progress when only optional expert_documents is completed', () => {
    const tasks = cloneDefaultOnboardingTasks();
    tasks.expert_documents.status = 'completed';

    const result = deriveOnboardingStatus(tasks, null);

    expect(result.status).toBe('in_progress');
    expect(result.completed_at).toBeNull();
  });

  it('preserves existing completed_at once already completed', () => {
    const existing = new Date('2026-12-29T08:00:00.000Z');
    const tasks = cloneDefaultOnboardingTasks();
    tasks.setup_profile.status = 'completed';
    tasks.consultation_pricing.status = 'completed';
    tasks.payout_account.status = 'completed';

    const result = deriveOnboardingStatus(tasks, existing);

    expect(result.status).toBe('completed');
    expect(result.completed_at).toEqual(existing);
  });

  it('merges partial task JSONB with defaults while locking required flags', () => {
    const merged = mergeOnboardingTasks({
      consultation_pricing: {
        status: 'completed',
        required: false,
        completed_at: '2026-12-31T10:00:00.000Z',
      },
    } as any);

    expect(merged.setup_profile.status).toBe('pending');
    expect(merged.setup_profile.required).toBe(true);
    expect(merged.consultation_pricing.status).toBe('completed');
    expect(merged.consultation_pricing.required).toBe(true);
    expect(merged.payout_account.status).toBe('pending');
    expect(merged.payout_account.required).toBe(true);
    expect(merged.expert_documents.status).toBe('pending');
    expect(merged.expert_documents.required).toBe(false);
  });
});
