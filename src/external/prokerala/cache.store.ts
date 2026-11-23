import { Inject, Injectable, Logger } from "@nestjs/common";
import { DRIZZLE } from "@/core/drizzledb/drizzle.constants";
import type { DrizzleDb } from "@/core/drizzledb/drizzle.types";
import { prokeralaCache } from "@/core/drizzledb/schema/prokerala-cache.schema";
import { and, eq, sql } from "drizzle-orm";
import type { KeyvStoreAdapter, StoredData } from "keyv";

/**
 * Custom cache-manager store backed by the Drizzle Postgres connection.
 *
 * Stores Prokerala API response cache rows in the `prokerala_cache` table
 * (`cache_key` text PK, `data` jsonb, `expires_at` timestamptz).
 *
 * Cache key strategy: `prokerala:{endpoint}:{normalized-params}`.
 *
 * All operations are wrapped in try/catch; failures are non-fatal and
 * reported via Logger. Cache never blocks a Prokerala API request.
 */
@Injectable()
export class ProkeralaCacheStore implements KeyvStoreAdapter {
  name = "prokerala-cache";
  opts: any;

  private readonly logger = new Logger(ProkeralaCacheStore.name);

  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDb) {}

  async get<Value>(key: string): Promise<StoredData<Value> | undefined> {
    try {
      const now = new Date();
      const rows = await this.db
        .select({
          data: prokeralaCache.data,
          expiresAt: prokeralaCache.expiresAt,
        })
        .from(prokeralaCache)
        .where(
          and(
            eq(prokeralaCache.cacheKey, key),
            sql`${prokeralaCache.expiresAt} > ${now}`,
          ),
        )
        .limit(1);

      if (rows.length === 0) {
        return undefined;
      }

      return { value: rows[0].data as Value };
    } catch (error) {
      this.logger.error(`Cache GET failed for key ${key}`, error);
      return undefined;
    }
  }

  async set(key: string, value: any, ttl?: number): Promise<boolean> {
    try {
      const expiresAt = ttl
        ? new Date(Date.now() + ttl)
        : new Date(Date.now() + 60 * 60 * 1000); // default 1h TTL

      await this.db
        .insert(prokeralaCache)
        .values({ cacheKey: key, data: value, expiresAt })
        .onConflictDoUpdate({
          target: prokeralaCache.cacheKey,
          set: { data: value, expiresAt },
        });

      return true;
    } catch (error) {
      this.logger.error(`Cache SET failed for key ${key}`, error);
      return false;
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      await this.db
        .delete(prokeralaCache)
        .where(eq(prokeralaCache.cacheKey, key));
      return true;
    } catch (error) {
      this.logger.error(`Cache DELETE failed for key ${key}`, error);
      return false;
    }
  }

  async clear(): Promise<void> {
    try {
      await this.db.delete(prokeralaCache);
    } catch (error) {
      this.logger.error("Cache CLEAR failed", error);
    }
  }

  disconnect?(): Promise<void> {
    // No-op: the Drizzle pg pool is owned by DrizzleService, not this store.
    return Promise.resolve();
  }

  on(event: string, listener: (...args: any[]) => void): this {
    // No-op event emitter: cache store does not emit events.
    return this;
  }
}
