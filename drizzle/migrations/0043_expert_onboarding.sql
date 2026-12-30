DO $$ BEGIN
  CREATE TYPE "expert"."onboarding_status" AS ENUM ('pending', 'in_progress', 'completed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "expert"."expert_onboarding" (
  "id" serial PRIMARY KEY NOT NULL,
  "expert_id" integer NOT NULL UNIQUE,
  "status" "expert"."onboarding_status" NOT NULL DEFAULT 'pending',
  "tasks" jsonb NOT NULL DEFAULT '{"consultation_pricing":{"status":"pending","required":true,"completed_at":null},"payout_account":{"status":"pending","required":true,"completed_at":null},"expert_documents":{"status":"pending","required":false,"completed_at":null}}'::jsonb,
  "completed_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "expert_onboarding_expert_id_account_id_fk"
    FOREIGN KEY ("expert_id") REFERENCES "expert"."account"("id") ON DELETE CASCADE
);
--> statement-breakpoint
INSERT INTO "expert"."expert_onboarding" ("expert_id", "status", "tasks", "completed_at")
SELECT
  a."id",
  CASE
    WHEN has_pricing AND has_payout THEN 'completed'::"expert"."onboarding_status"
    WHEN has_pricing OR has_payout OR has_docs THEN 'in_progress'::"expert"."onboarding_status"
    ELSE 'pending'::"expert"."onboarding_status"
  END,
  jsonb_build_object(
    'consultation_pricing', jsonb_build_object(
      'status', CASE WHEN has_pricing THEN 'completed' ELSE 'pending' END,
      'required', true,
      'completed_at', CASE WHEN has_pricing THEN COALESCE(a."onboarding_completed_at", now()) ELSE NULL END
    ),
    'payout_account', jsonb_build_object(
      'status', CASE WHEN has_payout THEN 'completed' ELSE 'pending' END,
      'required', true,
      'completed_at', CASE WHEN has_payout THEN COALESCE(a."onboarding_completed_at", now()) ELSE NULL END
    ),
    'expert_documents', jsonb_build_object(
      'status', CASE WHEN has_docs THEN 'completed' ELSE 'pending' END,
      'required', false,
      'completed_at', CASE WHEN has_docs THEN COALESCE(a."onboarding_completed_at", now()) ELSE NULL END
    )
  ),
  CASE
    WHEN has_pricing AND has_payout THEN COALESCE(a."onboarding_completed_at", now())
    ELSE NULL
  END
FROM "expert"."account" a
CROSS JOIN LATERAL (
  SELECT
    EXISTS (
      SELECT 1 FROM "expert"."expert_consultation_pricing" p
      WHERE p."expert_id" = a."id" AND p."is_active" = true
    ) AS has_pricing,
    EXISTS (
      SELECT 1 FROM "expert"."expert_payout_accounts" pa
      WHERE pa."expert_id" = a."id"
    ) AS has_payout,
    (
      a."documents" IS NOT NULL
      AND jsonb_typeof(a."documents"::jsonb) = 'array'
      AND jsonb_array_length(a."documents"::jsonb) > 0
    ) AS has_docs
) flags
ON CONFLICT ("expert_id") DO NOTHING;
