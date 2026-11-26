--> statement-breakpoint
ALTER TABLE "client"."account"
  ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb;
--> statement-breakpoint
ALTER TABLE "expert"."account"
  ADD COLUMN IF NOT EXISTS "metadata" json DEFAULT '{}'::json;
--> statement-breakpoint
ALTER TABLE "consultations"."consultations"
  ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb;