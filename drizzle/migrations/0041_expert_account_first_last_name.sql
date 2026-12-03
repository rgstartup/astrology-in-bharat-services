--> statement-breakpoint
ALTER TABLE "expert"."account"
  ADD COLUMN IF NOT EXISTS "first_name" varchar(255);
--> statement-breakpoint
ALTER TABLE "expert"."account"
  ADD COLUMN IF NOT EXISTS "last_name" varchar(255);
