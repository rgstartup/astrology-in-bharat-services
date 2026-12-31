CREATE TYPE "expert"."onboarding_status" AS ENUM('pending', 'in_progress', 'completed');--> statement-breakpoint
CREATE TYPE "public"."payout_account_onboarding_status_enum" AS ENUM('PENDING', 'INITIATED', 'VALIDATED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."payout_account_type_enum" AS ENUM('bank_account', 'vpa', 'wallet', 'card', 'other');--> statement-breakpoint
ALTER TYPE "public"."payout_provider_account_status_enum" RENAME TO "payout_provider_config_status_enum";--> statement-breakpoint
CREATE TABLE "taxonomy"."consultation_topics" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"icon" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "consultation_topics_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "expert"."expert_consultation_notes" (
	"id" serial PRIMARY KEY NOT NULL,
	"consultation_id" integer NOT NULL,
	"expert_id" integer NOT NULL,
	"client_id" integer NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"entries" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expert"."expert_onboarding" (
	"id" serial PRIMARY KEY NOT NULL,
	"expert_id" integer NOT NULL,
	"status" "expert"."onboarding_status" DEFAULT 'pending' NOT NULL,
	"tasks" jsonb DEFAULT '{"consultation_pricing":{"status":"pending","required":true,"completed_at":null},"payout_account":{"status":"pending","required":true,"completed_at":null},"expert_documents":{"status":"pending","required":false,"completed_at":null}}'::jsonb NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "expert_onboarding_expert_id_unique" UNIQUE("expert_id")
);
--> statement-breakpoint
CREATE TABLE "expert"."expert_quick_questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"expert_id" integer NOT NULL,
	"quick_question_id" integer NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "taxonomy"."professions" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"icon" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "professions_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "taxonomy"."quick_questions" (
	"id" serial PRIMARY KEY NOT NULL,
	"question" text NOT NULL,
	"created_by_expert_id" integer,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "taxonomy"."specializations" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"icon" text,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "specializations_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "taxonomy"."tags" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "expert"."expert_payout_platform_accounts" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "payments"."payout_platform_accounts" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "expert"."expert_payout_platform_accounts" CASCADE;--> statement-breakpoint
DROP TABLE "payments"."payout_platform_accounts" CASCADE;--> statement-breakpoint
ALTER TABLE "payments"."payout_provider_accounts" RENAME TO "payout_provider_configs";--> statement-breakpoint
ALTER TABLE "payments"."payout_account_references" DROP CONSTRAINT "payout_account_references_payout_provider_account_id_payout_provider_accounts_id_fk";
--> statement-breakpoint
ALTER TABLE "payments"."payout_accounts" DROP CONSTRAINT "payout_accounts_payout_provider_account_id_payout_provider_accounts_id_fk";
--> statement-breakpoint
ALTER TABLE "payments"."payout_onboardings" DROP CONSTRAINT "payout_onboardings_payout_provider_account_id_payout_provider_accounts_id_fk";
--> statement-breakpoint
ALTER TABLE "payments"."payout_provider_configs" DROP CONSTRAINT "payout_provider_accounts_provider_id_providers_id_fk";
--> statement-breakpoint
ALTER TABLE "payments"."payout_webhook_events" DROP CONSTRAINT "payout_webhook_events_payout_provider_account_id_payout_provider_accounts_id_fk";
--> statement-breakpoint
ALTER TABLE "payments"."payouts" DROP CONSTRAINT "payouts_payout_provider_account_id_payout_provider_accounts_id_fk";
--> statement-breakpoint
DROP INDEX "payments"."payout_provider_accounts_provider_environment_idx";--> statement-breakpoint
ALTER TABLE "consultations"."consultation_billings" ALTER COLUMN "earning_split_id" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "payments"."payout_accounts" ALTER COLUMN "account_type" SET DEFAULT 'bank_account'::"public"."payout_account_type_enum";--> statement-breakpoint
ALTER TABLE "payments"."payout_accounts" ALTER COLUMN "account_type" SET DATA TYPE "public"."payout_account_type_enum" USING "account_type"::"public"."payout_account_type_enum";--> statement-breakpoint
ALTER TABLE "client"."account" ADD COLUMN "metadata" jsonb DEFAULT '{}'::jsonb;--> statement-breakpoint
ALTER TABLE "consultations"."consultation_billings" ADD COLUMN "settlement_snapshot" jsonb;--> statement-breakpoint
ALTER TABLE "consultations"."consultations" ADD COLUMN "metadata" jsonb DEFAULT '{}'::jsonb;--> statement-breakpoint
ALTER TABLE "finance"."earning_allocations" ADD COLUMN "earning_split_id" bigint;--> statement-breakpoint
ALTER TABLE "finance"."earning_splits" ADD COLUMN "currency" varchar(3) DEFAULT 'INR' NOT NULL;--> statement-breakpoint
ALTER TABLE "finance"."earning_splits" ADD COLUMN "policy_version" integer;--> statement-breakpoint
ALTER TABLE "finance"."earning_splits" ADD COLUMN "settlement_result" jsonb;--> statement-breakpoint
ALTER TABLE "expert"."account" ADD COLUMN "first_name" varchar(255);--> statement-breakpoint
ALTER TABLE "expert"."account" ADD COLUMN "last_name" varchar(255);--> statement-breakpoint
ALTER TABLE "expert"."account" ADD COLUMN "metadata" json DEFAULT '{}'::json;--> statement-breakpoint
ALTER TABLE "payments"."payout_accounts" ADD COLUMN "details" jsonb;--> statement-breakpoint
ALTER TABLE "payments"."payout_accounts" ADD COLUMN "onboarding_status" "payout_account_onboarding_status_enum" DEFAULT 'PENDING' NOT NULL;--> statement-breakpoint
ALTER TABLE "expert"."expert_consultation_notes" ADD CONSTRAINT "expert_consultation_notes_consultation_id_consultations_id_fk" FOREIGN KEY ("consultation_id") REFERENCES "consultations"."consultations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expert"."expert_consultation_notes" ADD CONSTRAINT "expert_consultation_notes_expert_id_account_id_fk" FOREIGN KEY ("expert_id") REFERENCES "expert"."account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expert"."expert_consultation_notes" ADD CONSTRAINT "expert_consultation_notes_client_id_account_id_fk" FOREIGN KEY ("client_id") REFERENCES "client"."account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expert"."expert_onboarding" ADD CONSTRAINT "expert_onboarding_expert_id_account_id_fk" FOREIGN KEY ("expert_id") REFERENCES "expert"."account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expert"."expert_quick_questions" ADD CONSTRAINT "expert_quick_questions_expert_id_account_id_fk" FOREIGN KEY ("expert_id") REFERENCES "expert"."account"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "expert"."expert_quick_questions" ADD CONSTRAINT "expert_quick_questions_quick_question_id_quick_questions_id_fk" FOREIGN KEY ("quick_question_id") REFERENCES "taxonomy"."quick_questions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "UQ_taxonomy_consultation_topics_slug" ON "taxonomy"."consultation_topics" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "UQ_expert_consultation_notes_consult_expert" ON "expert"."expert_consultation_notes" USING btree ("consultation_id","expert_id");--> statement-breakpoint
CREATE UNIQUE INDEX "UQ_expert_quick_questions" ON "expert"."expert_quick_questions" USING btree ("expert_id","quick_question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "UQ_taxonomy_professions_slug" ON "taxonomy"."professions" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "UQ_taxonomy_quick_questions_question" ON "taxonomy"."quick_questions" USING btree ("question");--> statement-breakpoint
CREATE UNIQUE INDEX "UQ_taxonomy_specializations_slug" ON "taxonomy"."specializations" USING btree ("slug");--> statement-breakpoint
CREATE UNIQUE INDEX "UQ_taxonomy_tags_name" ON "taxonomy"."tags" USING btree ("name");--> statement-breakpoint
ALTER TABLE "finance"."earning_allocations" ADD CONSTRAINT "earning_allocations_earning_split_id_earning_splits_id_fk" FOREIGN KEY ("earning_split_id") REFERENCES "finance"."earning_splits"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments"."payout_account_references" ADD CONSTRAINT "payout_account_references_payout_provider_account_id_payout_provider_configs_id_fk" FOREIGN KEY ("payout_provider_account_id") REFERENCES "payments"."payout_provider_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments"."payout_accounts" ADD CONSTRAINT "payout_accounts_payout_provider_account_id_payout_provider_configs_id_fk" FOREIGN KEY ("payout_provider_account_id") REFERENCES "payments"."payout_provider_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments"."payout_onboardings" ADD CONSTRAINT "payout_onboardings_payout_provider_account_id_payout_provider_configs_id_fk" FOREIGN KEY ("payout_provider_account_id") REFERENCES "payments"."payout_provider_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments"."payout_provider_configs" ADD CONSTRAINT "payout_provider_configs_provider_id_providers_id_fk" FOREIGN KEY ("provider_id") REFERENCES "payments"."providers"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments"."payout_webhook_events" ADD CONSTRAINT "payout_webhook_events_payout_provider_account_id_payout_provider_configs_id_fk" FOREIGN KEY ("payout_provider_account_id") REFERENCES "payments"."payout_provider_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments"."payouts" ADD CONSTRAINT "payouts_payout_provider_account_id_payout_provider_configs_id_fk" FOREIGN KEY ("payout_provider_account_id") REFERENCES "payments"."payout_provider_configs"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "earning_allocations_split_id_idx" ON "finance"."earning_allocations" USING btree ("earning_split_id");--> statement-breakpoint
CREATE UNIQUE INDEX "earning_splits_ref_type_ref_id_uidx" ON "finance"."earning_splits" USING btree ("reference_type","reference_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payout_provider_configs_provider_environment_idx" ON "payments"."payout_provider_configs" USING btree ("provider_id","environment");--> statement-breakpoint
ALTER TABLE "expert"."account" DROP COLUMN "kyc_status";--> statement-breakpoint
DROP TYPE "public"."account_kyc_status_enum";--> statement-breakpoint
DROP TYPE "public"."payout_account_validation_status_enum";