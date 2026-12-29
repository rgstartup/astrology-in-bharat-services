import "dotenv/config";
import { registerAs } from "@nestjs/config";
import { DataSource, DataSourceOptions } from "typeorm";

export interface DatabaseConfig {
  url?: string;
  host: string;
  port: number;
  username: string;
  password: string;
  database: string;
  max_connections: number;
  ssl_mode: boolean;
}

export default registerAs<Partial<DatabaseConfig>>("database", () => ({
  url: process.env.DATABASE_URL,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
  username: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  max_connections: process.env.DB_MAX_CONNECTIONS
    ? parseInt(process.env.DB_MAX_CONNECTIONS, 10)
    : 10,
  ssl_mode: process.env.SSL_MODE === "true",
}));

const getDataSourceOptions = (): DataSourceOptions => {
  const baseOptions = {
    entities: [import.meta.dirname + "/../**/*.entity{.ts,.js}"],
    migrations: [import.meta.dirname + "/migrations/**/*{.ts,.js}"],
    // synchronize: process.env.NODE_ENV !== 'production', // set to false in production
    synchronize: false, // set to false in production
    poolSize: process.env.DB_MAX_CONNECTIONS
      ? parseInt(process.env.DB_MAX_CONNECTIONS, 10)
      : 10,
  };

  if (process.env.DATABASE_URL) {
    return {
      type: "postgres",
      url: process.env.DATABASE_URL,
      ...baseOptions,
    };
  }

  return {
    type: "postgres",
    host: process.env.DB_HOST,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
    username: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    ...baseOptions,
  };
};

export const dataSource = new DataSource(getDataSourceOptions());
