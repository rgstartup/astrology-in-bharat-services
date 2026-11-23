import { CACHE_MANAGER, Cache } from "@nestjs/cache-manager";
import { Inject, InternalServerErrorException, Logger } from "@nestjs/common";
import { ProkeralaAuthService } from "./auth.service";

export interface ProkeralaFetchOptions {
  /** Optional cache key. When set, the response is cached and reused. */
  cacheKey?: string;
  /** Optional cache TTL override in milliseconds. */
  cacheTtl?: number;
  /** Extra headers merged with the default Authorization + Accept headers. */
  headers?: Record<string, string>;
  /** Number of retry attempts on retryable errors (default 0). */
  retries?: number;
  /** Base delay in ms for exponential backoff (default 1000). */
  retryBaseDelayMs?: number;
}

export class ProkeralaFetchService {
  private readonly logger = new Logger(ProkeralaFetchService.name);

  constructor(
    @Inject(CACHE_MANAGER) private readonly cacheManager: Cache,
    private readonly authService: ProkeralaAuthService,
  ) {}

  /**
   * Execute a Prokerala API request with token rotation and caching.
   *
   * Flow:
   * 1. If `cacheKey` is set, try cache read; return cached value on hit.
   * 2. Resolve/rotate the access token via `getAccessToken()`.
   * 3. Fetch the URL with `Authorization: Bearer <token>`.
   * 4. On non-ok, throw `InternalServerErrorException` (status included in message).
   * 5. Parse JSON, apply optional `transform`, cache the result if `cacheKey` set.
   * 6. Return the result.
   *
   * Cache read/write failures are non-fatal: they fall back to the API.
   */
  async fetch<T = Record<string, unknown>>(
    url: string,
    options: ProkeralaFetchOptions = {},
  ): Promise<T> {
    const { cacheKey, cacheTtl, headers, retries = 3, retryBaseDelayMs = 1000 } =
      options;

    // 1. Cache read
    if (cacheKey) {
      try {
        const cached = await this.cacheManager.get<T>(cacheKey);
        if (cached) {
          this.logger.log(`Returning cached response for ${cacheKey}`);
          return cached;
        }
      } catch (e) {
        this.logger.warn(
          `Cache read failed for ${cacheKey}, falling back to API:`,
          e,
        );
      }
    }

    // 2. Resolve token once (reused across retries)
    const token = await this.authService.getAccessToken();

    // 3. HTTP fetch with retry + exponential backoff
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetch(url, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
            ...headers,
          },
        });

        // 4. Handle non-ok
        if (!response.ok) {
          const errorBody = await response.text();
          this.logger.error(
            `Prokerala API Error: ${response.status} ${response.url}`,
            errorBody,
          );
          lastError = new InternalServerErrorException(
            `Prokerala API call failed with status ${response.status}`,
          );

          // Retry only on retryable statuses (429, 5xx)
          const status = response.status;
          const retryable = status === 429 || (status >= 500 && status < 600);
          if (attempt < retries && retryable) {
            const delayMs = retryBaseDelayMs * Math.pow(2, attempt);
            this.logger.warn(
              `Retrying Prokerala API call (attempt ${attempt + 1}/${retries}) in ${delayMs}ms due to status ${status}`,
            );
            await new Promise((resolve) =>
              setTimeout(resolve, delayMs),
            );
            continue;
          }
          throw lastError;
        }

        // 5. Parse JSON
        const result = (await response.json()) as T;

        // 6. Cache write
        if (cacheKey) {
          try {
            await this.cacheManager.set(cacheKey, result, cacheTtl);
          } catch (e) {
            this.logger.warn(`Cache write failed for ${cacheKey}:`, e);
          }
        }

        return result;
      } catch (error) {
        lastError = error;
        // InternalServerErrorException (non-retryable HTTP status or retries
        // exhausted): break out of the retry loop immediately.
        if (error instanceof InternalServerErrorException) {
          throw error;
        }
        // Network/parse error — retry if attempts remain.
        if (attempt < retries) {
          const delayMs = retryBaseDelayMs * Math.pow(2, attempt);
          this.logger.warn(
            `Retrying Prokerala API call (attempt ${attempt + 1}/${retries}) in ${delayMs}ms: ${(error as Error)?.message}`,
          );
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    }

    throw lastError;
  }
}
