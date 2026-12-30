import { Seeder } from 'typeorm-extension';
import { DataSource } from 'typeorm';

const GLOBAL_POLICY_CODE = 'GLOBAL_REALTIME_CONSULTATION_V1';
const PLATFORM_RULE_CODE = 'GLOBAL_PLATFORM_PERCENT_V1';

/**
 * Seeds the mandatory global realtime consultation earning policy (immutable, versioned).
 *
 * Ensures an active GLOBAL policy always exists in DB so `EarningPolicyResolver`
 * can settle consultations without relying on hardcoded fallbacks.
 * Does not seed a GST rule (optional, defaults to 0 until explicitly configured).
 */
export class EarningPolicySeeder implements Seeder {
  async run(dataSource: DataSource): Promise<void> {
    const queryRunner = dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();

    try {
      const existingPolicies: Array<{ id: number }> = await queryRunner.query(
        `SELECT id FROM "finance"."earning_policies" WHERE code = $1 LIMIT 1`,
        [GLOBAL_POLICY_CODE],
      );

      let policyId: number;
      if (existingPolicies.length > 0) {
        policyId = existingPolicies[0].id;
      } else {
        const inserted: Array<{ id: number }> = await queryRunner.query(
          `INSERT INTO "finance"."earning_policies" (
            code, name, category, type, version, currency, status, effective_from, effective_until
          ) VALUES ($1, $2, 'consultation', 'realtime_consultation', 1, 'INR', 'active', '2025-01-01T00:00:00Z', NULL)
          RETURNING id`,
          [GLOBAL_POLICY_CODE, 'Global Realtime Consultation Policy v1'],
        );
        policyId = inserted[0].id;
      }

      const existingAssignments: Array<{ id: number }> =
        await queryRunner.query(
          `SELECT id FROM "finance"."earning_policy_assignments"
           WHERE earning_policy_id = $1 AND subject_type = 'global' AND subject_id IS NULL
           LIMIT 1`,
          [policyId],
        );

      if (existingAssignments.length === 0) {
        await queryRunner.query(
          `INSERT INTO "finance"."earning_policy_assignments" (
            earning_policy_id, subject_type, subject_id, effective_from, effective_until, priority
          ) VALUES ($1, 'global', NULL, '2025-01-01T00:00:00Z', NULL, 0)`,
          [policyId],
        );
      }

      const existingRules: Array<{ id: number }> = await queryRunner.query(
        `SELECT id FROM "finance"."earning_policy_rules"
         WHERE earning_policy_id = $1 AND code = $2
         LIMIT 1`,
        [policyId, PLATFORM_RULE_CODE],
      );

      if (existingRules.length === 0) {
        await queryRunner.query(
          `INSERT INTO "finance"."earning_policy_rules" (
            earning_policy_id, code, name, recipient_type, calculation_method, value, currency, status, version
          ) VALUES ($1, $2, $3, 'platform', 'percentage', 30.0000, 'INR', 'active', 1)`,
          [policyId, PLATFORM_RULE_CODE, 'Platform Fee (30%)'],
        );
      }

      await queryRunner.commitTransaction();
    } catch (error) {
      await queryRunner.rollbackTransaction();
      throw error;
    } finally {
      await queryRunner.release();
    }
  }
}
