import { Module } from "@nestjs/common";
import { CacheModule } from "@nestjs/cache-manager";
import { DRIZZLE } from "@/core/drizzledb/drizzle.constants";
import type { DrizzleDb } from "@/core/drizzledb/drizzle.types";
import type { KeyvStoreAdapter } from "keyv";
import { ProkeralaService } from "./prokerala.service";
import { ProkeralaAuthService } from "./auth.service";
import { ProkeralaCacheStore } from "./cache.store";
import { ProkeralaFetchService } from "./fetch.service";

@Module({
  imports: [
    CacheModule.registerAsync({
      inject: [DRIZZLE],
      useFactory: (db: DrizzleDb) => ({
        stores: [new ProkeralaCacheStore(db) as KeyvStoreAdapter],
        ttl: parseInt(process.env.PROKERALA_CACHE_TTL_MS ?? "900000", 10), // default 15 min
      }),
    }),
  ],
  providers: [
    ProkeralaService,
    ProkeralaAuthService,
    ProkeralaCacheStore,
    ProkeralaFetchService,
  ],
  exports: [ProkeralaService, ProkeralaAuthService, ProkeralaFetchService],
})
export class ProkeralaModule {}
