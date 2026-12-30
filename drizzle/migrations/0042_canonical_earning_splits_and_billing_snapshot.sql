-- Expand phase: canonical earning_splits settlement + allocation split FK + billing snapshot

-- 1. finance.earning_splits: currency, version, canonical snapshot, unique ref idempotency
ALTER TABLE "finance"."earning_splits"
  ADD COLUMN IF NOT EXISTS "currency" varchar(3) NOT NULL DEFAULT 'INR';
--> statement-breakpoint
ALTER TABLE "finance"."earning_splits"
  ADD COLUMN IF NOT EXISTS "policy_version" integer;
--> statement-breakpoint
ALTER TABLE "finance"."earning_splits"
  ADD COLUMN IF NOT EXISTS "settlement_result" jsonb;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "earning_splits_ref_type_ref_id_uidx"
  ON "finance"."earning_splits" ("reference_type", "reference_id");
--> statement-breakpoint

-- 2. finance.earning_allocations: link directly back to canonical earning_splits
ALTER TABLE "finance"."earning_allocations"
  ADD COLUMN IF NOT EXISTS "earning_split_id" bigint;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "finance"."earning_allocations"
    ADD CONSTRAINT "earning_allocations_earning_split_id_earning_splits_id_fk"
    FOREIGN KEY ("earning_split_id") REFERENCES "finance"."earning_splits"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "earning_allocations_split_id_idx"
  ON "finance"."earning_allocations" ("earning_split_id");
--> statement-breakpoint

-- 3. consultations.consultation_billings: fix earning_split_id type (bigint) + add JSON snapshot
ALTER TABLE "consultations"."consultation_billings"
  ALTER COLUMN "earning_split_id" TYPE bigint;
--> statement-breakpoint
ALTER TABLE "consultations"."consultation_billings"
  ADD COLUMN IF NOT EXISTS "settlement_snapshot" jsonb;
