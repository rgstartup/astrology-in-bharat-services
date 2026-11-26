-- Backfill expert.account.metadata from legacy link tables
UPDATE "expert"."account" a
SET "metadata" = (COALESCE(a."metadata"::jsonb, '{}'::jsonb) || jsonb_build_object(
  'professions', (
    SELECT COALESCE(array_agg(p."slug"), ARRAY[]::text[])
    FROM "expert"."expert_professions" ep
    JOIN "expert"."professions" p ON p."id" = ep."profession_id"
    WHERE ep."expert_id" = a."id"
  ),
  'specializations', (
    SELECT COALESCE(array_agg(s."slug"), ARRAY[]::text[])
    FROM "expert"."expert_specializations" es
    JOIN "expert"."specializations" s ON s."id" = es."specialization_id"
    WHERE es."expert_id" = a."id"
  )
))::json
WHERE EXISTS (
  SELECT 1 FROM "expert"."expert_professions" ep WHERE ep."expert_id" = a."id"
) OR EXISTS (
  SELECT 1 FROM "expert"."expert_specializations" es WHERE es."expert_id" = a."id"
);

-- Backfill client.account.metadata from preferences JSONB
UPDATE "client"."account" a
SET "metadata" = COALESCE(a."metadata", '{}'::jsonb) || jsonb_build_object(
  'consultation_topics', COALESCE(a."preferences"->'topics', '[]'::jsonb),
  'specializations', COALESCE(a."preferences"->'specializations', '[]'::jsonb),
  'professions', COALESCE(a."preferences"->'professions', '[]'::jsonb)
)
WHERE a."preferences" IS NOT NULL AND a."preferences" != '{}'::jsonb;

-- Backfill consultations.consultations.metadata from expert_consultation_notes
UPDATE "consultations"."consultations" c
SET "metadata" = COALESCE(c."metadata", '{}'::jsonb) || jsonb_build_object(
  'notes', COALESCE(ec."entries", '[]'::jsonb),
  'tags', COALESCE(ec."tags", '[]'::jsonb)
)
FROM "expert"."expert_consultation_notes" ec
WHERE ec."consultation_id" = c."id";