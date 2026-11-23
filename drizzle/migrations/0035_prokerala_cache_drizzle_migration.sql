-- Replace TypeORM-managed prokerala_cache table with Drizzle-managed schema
DROP TABLE IF EXISTS "prokerala_cache" CASCADE;--> statement-breakpoint

CREATE TABLE "prokerala_cache" (
	"cache_key" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);--> statement-breakpoint
