import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { InternalServerErrorException } from "@nestjs/common";
import { ProkeralaAuthService } from "./auth.service";
import { ProkeralaFetchService } from "./fetch.service";
import { ProkeralaService } from "./prokerala.service";
import { GetDailyHoroscopeUseCase } from "@/internal/astrology/use-cases/prokerala/get-daily-horoscope.usecase";
import { GetPanchangUseCase } from "@/internal/astrology/use-cases/prokerala/get-panchang.usecase";
import { GetPlanetaryPositionsUseCase } from "@/internal/astrology/use-cases/prokerala/get-planetary-positions.usecase";
import { GetGunaMilanUseCase } from "@/internal/astrology/use-cases/prokerala/get-guna-milan.usecase";
import { GetMangalDoshaUseCase } from "@/internal/astrology/use-cases/prokerala/get-mangal-dosha.usecase";
import { GetBirthDetailsUseCase } from "@/internal/astrology/use-cases/prokerala/get-birth-details.usecase";
import { GetKundliMatchingUseCase } from "@/internal/astrology/use-cases/prokerala/get-kundli-matching.usecase";
import { GetPanchangDailyUseCase } from "@/internal/astrology/use-cases/prokerala/get-panchang-daily.usecase";
import { GetFestivalsUseCase } from "@/internal/astrology/use-cases/prokerala/get-festivals.usecase";

const mockConfigService = {
  get: vi.fn(),
};

const mockCacheManager = {
  get: vi.fn(),
  set: vi.fn(),
};

const TOKEN_URL = "https://api.prokerala.com/token";

const makeTokenResponse = () => ({
  ok: true,
  json: vi.fn().mockResolvedValue({
    access_token: "test-access-token",
    expires_in: 3600,
  }),
});

const makeApiResponse = (data: any = { status: "success", data: {} }) => ({
  ok: true,
  json: vi.fn().mockResolvedValue(data),
});

describe("ProkeralaAuthService token rotation", () => {
  let service: ProkeralaAuthService;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetAllMocks();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    mockConfigService.get.mockImplementation((key: string) => {
      if (key === "PROKERALA_CLIENT_ID") return "test-client-id";
      if (key === "PROKERALA_CLIENT_SECRET") return "test-client-secret";
      return undefined;
    });

    service = new ProkeralaAuthService(mockConfigService as any);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("reuse valid cached token", () => {
    it("returns cached token without fetching when not expired", async () => {
      fetchMock.mockResolvedValue(makeTokenResponse());
      const now = Date.now();
      let currentTime = now;
      vi.spyOn(Date, "now").mockImplementation(() => currentTime);

      const token1 = await service.getAccessToken();
      expect(token1).toBe("test-access-token");
      expect(fetchMock).toHaveBeenCalledTimes(1);

      currentTime = now + 1000 * 1000;
      const token2 = await service.getAccessToken();
      expect(token2).toBe("test-access-token");
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe("rotate within 5 minutes of expiry", () => {
    it("fetches a new token when within 5 minutes of actual expiry", async () => {
      fetchMock.mockResolvedValue(makeTokenResponse());
      const now = Date.now();
      let currentTime = now;
      vi.spyOn(Date, "now").mockImplementation(() => currentTime);

      await service.getAccessToken();
      expect(fetchMock).toHaveBeenCalledTimes(1);

      currentTime = now + 3300 * 1000;
      await service.getAccessToken();
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it("does NOT refetch when more than 5 minutes before expiry", async () => {
      fetchMock.mockResolvedValue(makeTokenResponse());
      const now = Date.now();
      let currentTime = now;
      vi.spyOn(Date, "now").mockImplementation(() => currentTime);

      await service.getAccessToken();
      expect(fetchMock).toHaveBeenCalledTimes(1);

      currentTime = now + 3299 * 1000;
      await service.getAccessToken();
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
  });

  describe("errors", () => {
    it("throws when credentials are missing", async () => {
      mockConfigService.get.mockReturnValue(undefined);
      await expect(service.getAccessToken()).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it("throws when token endpoint returns non-ok", async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        json: vi.fn().mockResolvedValue({}),
      });
      await expect(service.getAccessToken()).rejects.toThrow(
        InternalServerErrorException,
      );
    });

    it("throws when no access_token in response", async () => {
      fetchMock.mockResolvedValue({
        ok: true,
        json: vi.fn().mockResolvedValue({ expires_in: 3600 }),
      });
      await expect(service.getAccessToken()).rejects.toThrow(
        InternalServerErrorException,
      );
    });
  });
});

describe("ProkeralaFetchService.fetch", () => {
  let service: ProkeralaFetchService;
  let fetchMock: ReturnType<typeof vi.fn>;
  let authService: ProkeralaAuthService;

  beforeEach(() => {
    vi.resetAllMocks();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    mockConfigService.get.mockImplementation((key: string) => {
      if (key === "PROKERALA_CLIENT_ID") return "test-client-id";
      if (key === "PROKERALA_CLIENT_SECRET") return "test-client-secret";
      return undefined;
    });

    mockCacheManager.get.mockResolvedValue(undefined);
    mockCacheManager.set.mockResolvedValue(undefined);

    authService = new ProkeralaAuthService(mockConfigService as any);

    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) {
        return Promise.resolve(makeTokenResponse());
      }
      return Promise.resolve(makeApiResponse());
    });

    service = new ProkeralaFetchService(mockCacheManager as any, authService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("fetches from API with Bearer token and returns parsed JSON", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
      return Promise.resolve(makeApiResponse({ horoscope: "test" }));
    });

    const result = await service.fetch(
      "https://api.prokerala.com/v2/horoscope/daily/advanced?sign=mesha",
    );

    expect(result).toEqual({ horoscope: "test" });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.prokerala.com/v2/horoscope/daily/advanced?sign=mesha",
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: "Bearer test-access-token",
          Accept: "application/json",
        }),
      }),
    );
  });

  it("returns cached response on cache hit without calling API", async () => {
    const cached = { status: "success", data: { horoscope: "cached" } };
    mockCacheManager.get.mockResolvedValue(cached);

    const result = await service.fetch(
      "https://api.prokerala.com/v2/horoscope/daily/advanced?sign=mesha",
      {
        cacheKey: "prokerala:daily-horoscope:mesha:en:2026-01-01",
      },
    );

    expect(result).toEqual(cached);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("caches result on cache miss", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
      return Promise.resolve(makeApiResponse({ horoscope: "fresh" }));
    });

    await service.fetch(
      "https://api.prokerala.com/v2/horoscope/daily/advanced?sign=mesha",
      {
        cacheKey: "prokerala:daily-horoscope:mesha:en:2026-01-01",
      },
    );

    expect(mockCacheManager.set).toHaveBeenCalledWith(
      "prokerala:daily-horoscope:mesha:en:2026-01-01",
      { horoscope: "fresh" },
      undefined,
    );
  });

  it("falls back to API when cache read throws", async () => {
    mockCacheManager.get.mockRejectedValue(new Error("cache down"));
    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
      return Promise.resolve(makeApiResponse({ horoscope: "fresh" }));
    });

    const result = await service.fetch(
      "https://api.prokerala.com/v2/horoscope/daily/advanced?sign=mesha",
      {
        cacheKey: "prokerala:daily-horoscope:mesha:en:2026-01-01",
      },
    );

    expect(result).toEqual({ horoscope: "fresh" });
    expect(fetchMock).toHaveBeenCalledTimes(2); // token + API
  });

  it("continues when cache write throws", async () => {
    mockCacheManager.set.mockRejectedValue(new Error("cache down"));
    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
      return Promise.resolve(makeApiResponse({ horoscope: "fresh" }));
    });

    const result = await service.fetch(
      "https://api.prokerala.com/v2/horoscope/daily/advanced?sign=mesha",
      {
        cacheKey: "prokerala:daily-horoscope:mesha:en:2026-01-01",
      },
    );

    expect(result).toEqual({ horoscope: "fresh" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("throws InternalServerErrorException on non-ok response", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
      return Promise.resolve({
        ok: false,
        status: 429,
        text: vi.fn().mockResolvedValue(""),
        json: vi.fn().mockResolvedValue({}),
      });
    });

    await expect(
      service.fetch(
        "https://api.prokerala.com/v2/astrology/panchang/advanced?datetime=2026-01-15",
        { retries: 0 },
      ),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it("passes extra headers to the fetch request", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
      return Promise.resolve(makeApiResponse({ ok: true }));
    });

    await service.fetch("https://api.prokerala.com/v2/test", {
      headers: { "X-Custom": "custom-value" },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.prokerala.com/v2/test",
      expect.objectContaining({
        headers: expect.objectContaining({
          "X-Custom": "custom-value",
        }),
      }),
    );
  });

  it("retries on 429 with exponential backoff", async () => {
    const rateLimited = {
      ok: false,
      status: 429,
      text: vi.fn().mockResolvedValue(""),
      json: vi.fn().mockResolvedValue({}),
    };
    const success = makeApiResponse({ panchang: "ok" });

    let callCount = 0;
    fetchMock.mockImplementation((url: string) => {
      callCount++;
      if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
      if (callCount <= 2) return Promise.resolve(rateLimited);
      return Promise.resolve(success);
    });

    vi.spyOn(globalThis, "setTimeout").mockImplementation((fn: any) => {
      fn();
      return 1 as unknown as NodeJS.Timeout;
    });

    const result = await service.fetch(
      "https://api.prokerala.com/v2/astrology/panchang/advanced?datetime=2026-01-15",
      { retries: 3 },
    );

    expect(result).toEqual({ panchang: "ok" });
    // token (1st attempt) + rate limited API (1st attempt) + success API (retry, token cached) = 3 calls
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not retry on non-retryable 400 errors", async () => {
    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
      return Promise.resolve({
        ok: false,
        status: 400,
        text: vi.fn().mockResolvedValue(""),
        json: vi.fn().mockResolvedValue({}),
      });
    });

    vi.spyOn(globalThis, "setTimeout");

    await expect(
      service.fetch(
        "https://api.prokerala.com/v2/astrology/panchang/advanced?datetime=2026-01-15",
        { retries: 3 },
      ),
    ).rejects.toThrow(InternalServerErrorException);

    // Only 1 API call (no retry on 400) + 1 token call = 2 calls
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(globalThis.setTimeout).not.toHaveBeenCalled();
  });
});

describe("ProkeralaService", () => {
  let service: ProkeralaService;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetAllMocks();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    mockConfigService.get.mockImplementation((key: string) => {
      if (key === "PROKERALA_CLIENT_ID") return "test-client-id";
      if (key === "PROKERALA_CLIENT_SECRET") return "test-client-secret";
      return undefined;
    });

    mockCacheManager.get.mockResolvedValue(undefined);
    mockCacheManager.set.mockResolvedValue(undefined);

    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) {
        return Promise.resolve(makeTokenResponse());
      }
      return Promise.resolve(makeApiResponse());
    });

    const authService = new ProkeralaAuthService(mockConfigService as any);
    const fetchService = new ProkeralaFetchService(
      mockCacheManager as any,
      authService,
    );
    service = new ProkeralaService(fetchService);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("caching", () => {
    it("getDailyHoroscope cache hit returns cached without calling API", async () => {
      const todayStr = new Date().toISOString().split("T")[0];
      const cached = { status: "success", data: { horoscope: "cached" } };
      mockCacheManager.get.mockResolvedValue(cached);

      const result = await service.getDailyHoroscope("mesha", "en");

      expect(result).toEqual(cached);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockCacheManager.get).toHaveBeenCalledWith(
        `prokerala:daily-horoscope:mesha:en:${todayStr}`,
      );
    });

    it("getDailyHoroscope cache miss calls API and stores result", async () => {
      const todayStr = new Date().toISOString().split("T")[0];
      const apiResult = { status: "success", data: { horoscope: "fresh" } };
      mockCacheManager.get.mockResolvedValue(undefined);
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse(apiResult));
      });

      const result = await service.getDailyHoroscope("vrishabha", "hi");

      expect(result).toEqual(apiResult);
      expect(fetchMock).toHaveBeenCalledTimes(2); // token + API
      expect(mockCacheManager.set).toHaveBeenCalledWith(
        `prokerala:daily-horoscope:vrishabha:hi:${todayStr}`,
        apiResult,
        undefined,
      );
    });

    it("getPanchang cache hit returns cached without calling API", async () => {
      const cached = { status: "success", data: { panchang: "cached" } };
      mockCacheManager.get.mockResolvedValue(cached);

      const result = await service.getPanchang({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
        lang: "en",
      });

      expect(result).toEqual(cached);
      expect(fetchMock).not.toHaveBeenCalled();
      expect(mockCacheManager.get).toHaveBeenCalledWith(
        "prokerala:panchang:2026-01-15:12.97:77.59:en",
      );
    });

    it("getPlanetaryPositions cache miss calls API and stores result", async () => {
      const apiResult = { status: "success", data: { panchang: [] } };
      mockCacheManager.get.mockResolvedValue(undefined);
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse(apiResult));
      });

      const result = await service.getPlanetaryPositions({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
        lang: "en",
      });

      expect(result).toEqual(apiResult);
      expect(fetchMock).toHaveBeenCalledTimes(2); // token + API
      expect(mockCacheManager.set).toHaveBeenCalledWith(
        "prokerala:planets:2026-01-15:12.97:77.59:en",
        apiResult,
        undefined,
      );
    });
  });

  describe("no-cache methods delegate to fetchService", () => {
    it("getGunaMilan calls fetch without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ guna_milan: 30 }));
      });

      const girl = {
        datetime: "1990-01-01",
        lat: "12.97",
        lon: "77.59",
        tz: "5.5",
      };
      const boy = {
        datetime: "1988-01-01",
        lat: "12.97",
        lon: "77.59",
        tz: "5.5",
      };

      const result = await service.getGunaMilan(girl, boy);

      expect(result).toEqual({ guna_milan: 30 });
      expect(fetchMock).toHaveBeenCalledTimes(2); // token + API
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });

    it("getMangalDosha calls fetch without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ mangal_dosha: false }));
      });

      const result = await service.getMangalDosha({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
      });

      expect(result).toEqual({ mangal_dosha: false });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });

    it("getBirthDetails calls fetch without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ birth_details: {} }));
      });

      const result = await service.getBirthDetails({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
      });

      expect(result).toEqual({ birth_details: {} });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });

    it("getKundliMatching calls fetch without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ matching: {} }));
      });

      const girl = {
        datetime: "1990-01-01",
        lat: "12.97",
        lon: "77.59",
        tz: "5.5",
      };
      const boy = {
        datetime: "1988-01-01",
        lat: "12.97",
        lon: "77.59",
        tz: "5.5",
      };

      const result = await service.getKundliMatching(girl, boy);

      expect(result).toEqual({ matching: {} });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });

    it("getFestivals calls fetch without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ festivals: [] }));
      });

      const result = await service.getFestivals(2026, "en");

      expect(result).toEqual({ festivals: [] });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });
  });

  describe("getPanchangDaily delegates to fetch service", () => {
    it("calls fetch with panchang URL and no cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ panchang: "ok" }));
      });

      const result = await service.getPanchangDaily({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
        lang: "en",
      });

      expect(result).toEqual({ panchang: "ok" });
      expect(fetchMock).toHaveBeenCalledTimes(2); // token + API
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });

    it("propagates fetch errors without retry", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve({
          ok: false,
          status: 400,
          text: vi.fn().mockResolvedValue(""),
          json: vi.fn().mockResolvedValue({}),
        });
      });

      await expect(
        service.getPanchangDaily({
          datetime: "2026-01-15T10:00:00Z",
          lat: "12.97",
          lon: "77.59",
          lang: "en",
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });
});

describe("use-cases", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let authService: ProkeralaAuthService;
  let fetchService: ProkeralaFetchService;

  beforeEach(() => {
    vi.resetAllMocks();
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    mockConfigService.get.mockImplementation((key: string) => {
      if (key === "PROKERALA_CLIENT_ID") return "test-client-id";
      if (key === "PROKERALA_CLIENT_SECRET") return "test-client-secret";
      return undefined;
    });

    mockCacheManager.get.mockResolvedValue(undefined);
    mockCacheManager.set.mockResolvedValue(undefined);

    fetchMock.mockImplementation((url: string) => {
      if (url === TOKEN_URL) {
        return Promise.resolve(makeTokenResponse());
      }
      return Promise.resolve(makeApiResponse());
    });

    authService = new ProkeralaAuthService(mockConfigService as any);
    fetchService = new ProkeralaFetchService(
      mockCacheManager as any,
      authService,
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe("GetDailyHoroscopeUseCase", () => {
    it("fetches daily horoscope with cache key", async () => {
      const todayStr = new Date().toISOString().split("T")[0];
      const apiResult = { status: "success", data: { horoscope: "test" } };
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse(apiResult));
      });

      const useCase = new GetDailyHoroscopeUseCase(fetchService);
      const result = await useCase.execute({ sign: "mesha", lang: "en" });

      expect(result).toEqual(apiResult);
      expect(mockCacheManager.get).toHaveBeenCalledWith(
        `prokerala:daily-horoscope:mesha:en:${todayStr}`,
      );
    });
  });

  describe("GetPanchangUseCase", () => {
    it("fetches panchang with cache key", async () => {
      const apiResult = { status: "success", data: { panchang: "test" } };
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse(apiResult));
      });

      const useCase = new GetPanchangUseCase(fetchService);
      const result = await useCase.execute({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
        lang: "en",
      });

      expect(result).toEqual(apiResult);
      expect(mockCacheManager.get).toHaveBeenCalledWith(
        "prokerala:panchang:2026-01-15:12.97:77.59:en",
      );
    });
  });

  describe("GetPlanetaryPositionsUseCase", () => {
    it("fetches planetary positions with cache key", async () => {
      const apiResult = { status: "success", data: { planets: [] } };
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse(apiResult));
      });

      const useCase = new GetPlanetaryPositionsUseCase(fetchService);
      const result = await useCase.execute({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
        lang: "en",
      });

      expect(result).toEqual(apiResult);
      expect(mockCacheManager.get).toHaveBeenCalledWith(
        "prokerala:planets:2026-01-15:12.97:77.59:en",
      );
    });
  });

  describe("GetGunaMilanUseCase", () => {
    it("fetches guna milan without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ guna_milan: 30 }));
      });

      const useCase = new GetGunaMilanUseCase(fetchService);
      const girl = {
        datetime: "1990-01-01",
        lat: "12.97",
        lon: "77.59",
        tz: "5.5",
      };
      const boy = {
        datetime: "1988-01-01",
        lat: "12.97",
        lon: "77.59",
        tz: "5.5",
      };

      const result = await useCase.execute({ girl, boy });

      expect(result).toEqual({ guna_milan: 30 });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });
  });

  describe("GetMangalDoshaUseCase", () => {
    it("fetches mangal dosha without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ has_dosha: false }));
      });

      const useCase = new GetMangalDoshaUseCase(fetchService);
      const result = await useCase.execute({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
      });

      expect(result).toEqual({ has_dosha: false });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });
  });

  describe("GetBirthDetailsUseCase", () => {
    it("fetches birth details without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ birth_details: {} }));
      });

      const useCase = new GetBirthDetailsUseCase(fetchService);
      const result = await useCase.execute({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
      });

      expect(result).toEqual({ birth_details: {} });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });
  });

  describe("GetKundliMatchingUseCase", () => {
    it("fetches kundli matching advanced without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ matching: {} }));
      });

      const useCase = new GetKundliMatchingUseCase(fetchService);
      const girl = {
        datetime: "1990-01-01",
        lat: "12.97",
        lon: "77.59",
        tz: "5.5",
      };
      const boy = {
        datetime: "1988-01-01",
        lat: "12.97",
        lon: "77.59",
        tz: "5.5",
      };

      const result = await useCase.execute({ girl, boy });

      expect(result).toEqual({ matching: {} });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });
  });

  describe("GetPanchangDailyUseCase", () => {
    it("retries on 429 with backoff", async () => {
      const rateLimited = {
        ok: false,
        status: 429,
        text: vi.fn().mockResolvedValue(""),
        json: vi.fn().mockResolvedValue({}),
      };
      const success = makeApiResponse({ panchang: "ok" });

      let callCount = 0;
      fetchMock.mockImplementation((url: string) => {
        callCount++;
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        if (callCount <= 2) return Promise.resolve(rateLimited);
        return Promise.resolve(success);
      });

      vi.spyOn(globalThis, "setTimeout").mockImplementation((fn: any) => {
        fn();
        return 1 as unknown as NodeJS.Timeout;
      });

      const useCase = new GetPanchangDailyUseCase(fetchService);
      const result = await useCase.execute({
        datetime: "2026-01-15T10:00:00Z",
        lat: "12.97",
        lon: "77.59",
        lang: "en",
      });

      expect(result).toEqual({ panchang: "ok" });
      expect(fetchMock).toHaveBeenCalledTimes(3);
    });

    it("throws after exhausting retries", async () => {
      const rateLimited = {
        ok: false,
        status: 429,
        text: vi.fn().mockResolvedValue(""),
        json: vi.fn().mockResolvedValue({}),
      };

      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(rateLimited);
      });

      vi.spyOn(globalThis, "setTimeout").mockImplementation((fn: any) => {
        fn();
        return 1 as unknown as NodeJS.Timeout;
      });

      const useCase = new GetPanchangDailyUseCase(fetchService);
      await expect(
        useCase.execute({
          datetime: "2026-01-15T10:00:00Z",
          lat: "12.97",
          lon: "77.59",
          lang: "en",
        }),
      ).rejects.toThrow(InternalServerErrorException);
    });
  });

  describe("GetFestivalsUseCase", () => {
    it("fetches festivals without cache", async () => {
      fetchMock.mockImplementation((url: string) => {
        if (url === TOKEN_URL) return Promise.resolve(makeTokenResponse());
        return Promise.resolve(makeApiResponse({ festivals: [] }));
      });

      const useCase = new GetFestivalsUseCase(fetchService);
      const result = await useCase.execute({ year: 2026, lang: "en" });

      expect(result).toEqual({ festivals: [] });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(mockCacheManager.get).not.toHaveBeenCalled();
    });
  });
});
