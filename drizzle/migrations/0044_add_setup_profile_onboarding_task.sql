ALTER TABLE "expert"."expert_onboarding"
  ALTER COLUMN "tasks"
  SET DEFAULT '{"setup_profile":{"status":"pending","required":true,"completed_at":null},"consultation_pricing":{"status":"pending","required":true,"completed_at":null},"payout_account":{"status":"pending","required":true,"completed_at":null},"expert_documents":{"status":"pending","required":false,"completed_at":null}}'::jsonb;
--> statement-breakpoint
UPDATE "expert"."expert_onboarding" eo
SET
  "tasks" = eo."tasks" || jsonb_build_object(
    'setup_profile', jsonb_build_object(
      'status', CASE WHEN has_profile THEN 'completed' ELSE 'pending' END,
      'required', true,
      'completed_at', CASE WHEN has_profile THEN COALESCE(a."onboarding_completed_at", now()) ELSE NULL END
    )
  ),
  "status" = CASE
    WHEN has_profile
      AND (eo."tasks"->'consultation_pricing'->>'status') = 'completed'
      AND (eo."tasks"->'payout_account'->>'status') = 'completed'
      THEN 'completed'::"expert"."onboarding_status"
    WHEN has_profile
      OR (eo."tasks"->'consultation_pricing'->>'status') = 'completed'
      OR (eo."tasks"->'payout_account'->>'status') = 'completed'
      OR (eo."tasks"->'expert_documents'->>'status') = 'completed'
      THEN 'in_progress'::"expert"."onboarding_status"
    ELSE 'pending'::"expert"."onboarding_status"
  END,
  "completed_at" = CASE
    WHEN has_profile
      AND (eo."tasks"->'consultation_pricing'->>'status') = 'completed'
      AND (eo."tasks"->'payout_account'->>'status') = 'completed'
      THEN COALESCE(eo."completed_at", a."onboarding_completed_at", now())
    ELSE NULL
  END,
  "updated_at" = now()
FROM "expert"."account" a
CROSS JOIN LATERAL (
  SELECT (
    COALESCE(NULLIF(trim(a."first_name"), ''), NULLIF(trim(a."name"), '')) IS NOT NULL
  ) AS has_profile
) flags
WHERE a."id" = eo."expert_id"
  AND NOT (eo."tasks" ? 'setup_profile');
