ALTER TABLE "expert"."expert_consultation_notes"
  ADD COLUMN IF NOT EXISTS "entries" jsonb DEFAULT '[]'::jsonb NOT NULL;
