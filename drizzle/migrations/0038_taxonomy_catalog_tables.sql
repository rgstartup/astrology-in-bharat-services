CREATE SCHEMA IF NOT EXISTS "taxonomy";
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "taxonomy"."professions" (
  "id" serial PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "description" text,
  "icon" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "UQ_taxonomy_professions_slug"
  ON "taxonomy"."professions" ("slug");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "taxonomy"."specializations" (
  "id" serial PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "description" text,
  "icon" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "UQ_taxonomy_specializations_slug"
  ON "taxonomy"."specializations" ("slug");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "taxonomy"."consultation_topics" (
  "id" serial PRIMARY KEY NOT NULL,
  "title" text NOT NULL,
  "slug" text NOT NULL,
  "description" text,
  "icon" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "UQ_taxonomy_consultation_topics_slug"
  ON "taxonomy"."consultation_topics" ("slug");
--> statement-breakpoint
-- Seed professions from expert.professions
INSERT INTO "taxonomy"."professions" ("title", "slug", "description", "icon", "is_active", "sort_order", "created_at", "updated_at")
SELECT "title", "slug", "description", "icon", "is_active", "sort_order", "created_at", "updated_at"
FROM "expert"."professions"
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
-- Seed specializations from expert.specializations
INSERT INTO "taxonomy"."specializations" ("title", "slug", "description", "icon", "is_active", "sort_order", "created_at", "updated_at")
SELECT "title", "slug", "description", "icon", "is_active", "sort_order", "created_at", "updated_at"
FROM "expert"."specializations"
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
-- Seed consultation topics from consultations.consultation_topic
INSERT INTO "taxonomy"."consultation_topics" ("title", "slug", "description", "icon", "is_active", "sort_order", "created_at", "updated_at")
SELECT "title", "slug", "description", NULL, "is_active", "sort_order", "created_at", "updated_at"
FROM "consultations"."consultation_topic"
ON CONFLICT ("slug") DO NOTHING;
--> statement-breakpoint
-- Deprecation comments on legacy tables
COMMENT ON TABLE "expert"."professions" IS 'DEPRECATED: Use taxonomy.professions catalog instead.';
--> statement-breakpoint
COMMENT ON TABLE "expert"."specializations" IS 'DEPRECATED: Use taxonomy.specializations catalog instead.';
--> statement-breakpoint
COMMENT ON TABLE "expert"."expert_professions" IS 'DEPRECATED: Use taxonomy.professions catalog with slug validation.';
--> statement-breakpoint
COMMENT ON TABLE "expert"."expert_specializations" IS 'DEPRECATED: Use taxonomy.specializations catalog with slug validation.';
--> statement-breakpoint
COMMENT ON TABLE "expert"."profession_specializations" IS 'DEPRECATED: Profession-specialization relations now implicit via taxonomy catalog.';
--> statement-breakpoint
COMMENT ON TABLE "consultations"."consultation_topic" IS 'DEPRECATED: Use taxonomy.consultation_topics catalog instead.';