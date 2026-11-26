CREATE SCHEMA IF NOT EXISTS "taxonomy";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "taxonomy"."quick_questions" (
  "id" serial PRIMARY KEY NOT NULL,
  "question" text NOT NULL,
  "created_by_expert_id" integer,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "UQ_taxonomy_quick_questions_question"
  ON "taxonomy"."quick_questions" ("question");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "taxonomy"."tags" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "UQ_taxonomy_tags_name"
  ON "taxonomy"."tags" (lower("name"));
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "expert"."expert_quick_questions" (
  "id" serial PRIMARY KEY NOT NULL,
  "expert_id" integer NOT NULL,
  "quick_question_id" integer NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "UQ_expert_quick_questions"
  ON "expert"."expert_quick_questions" ("expert_id", "quick_question_id");
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'expert_quick_questions_expert_id_expert_accounts_id_fk'
  ) THEN
    ALTER TABLE "expert"."expert_quick_questions"
      ADD CONSTRAINT "expert_quick_questions_expert_id_expert_accounts_id_fk"
      FOREIGN KEY ("expert_id") REFERENCES "expert"."account"("id")
      ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'expert_quick_questions_quick_question_id_quick_questions_id_fk'
  ) THEN
    ALTER TABLE "expert"."expert_quick_questions"
      ADD CONSTRAINT "expert_quick_questions_quick_question_id_quick_questions_id_fk"
      FOREIGN KEY ("quick_question_id") REFERENCES "taxonomy"."quick_questions"("id")
      ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "expert"."expert_consultation_notes" (
  "id" serial PRIMARY KEY NOT NULL,
  "consultation_id" integer NOT NULL,
  "expert_id" integer NOT NULL,
  "client_id" integer NOT NULL,
  "note" text DEFAULT '' NOT NULL,
  "tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "UQ_expert_consultation_notes_consult_expert"
  ON "expert"."expert_consultation_notes" ("consultation_id", "expert_id");
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'expert_consultation_notes_consultation_id_consultations_id_fk'
  ) THEN
    ALTER TABLE "expert"."expert_consultation_notes"
      ADD CONSTRAINT "expert_consultation_notes_consultation_id_consultations_id_fk"
      FOREIGN KEY ("consultation_id") REFERENCES "consultations"."consultations"("id")
      ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'expert_consultation_notes_expert_id_expert_accounts_id_fk'
  ) THEN
    ALTER TABLE "expert"."expert_consultation_notes"
      ADD CONSTRAINT "expert_consultation_notes_expert_id_expert_accounts_id_fk"
      FOREIGN KEY ("expert_id") REFERENCES "expert"."account"("id")
      ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'expert_consultation_notes_client_id_client_accounts_id_fk'
  ) THEN
    ALTER TABLE "expert"."expert_consultation_notes"
      ADD CONSTRAINT "expert_consultation_notes_client_id_client_accounts_id_fk"
      FOREIGN KEY ("client_id") REFERENCES "client"."account"("id")
      ON DELETE cascade ON UPDATE no action;
  END IF;
END $$;
