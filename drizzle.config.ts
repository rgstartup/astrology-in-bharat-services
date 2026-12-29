import "dotenv/config";
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/core/drizzledb/schema/index.ts",
  out: "./drizzle/migrations",
  migrations: {
    schema: "drizzle",
  },
  dialect: "postgresql",
  dbCredentials: {
    host: process.env.DB_HOST!,
    port: Number(process.env.DB_PORT!),
    user: process.env.DB_USER!,
    password: process.env.DB_PASS!,
    database: process.env.DB_NAME!,
    ssl: Boolean(process.env.SSL_MODE)
      ? "require"
      : process.env.NODE_ENV === "production",
  },
});
