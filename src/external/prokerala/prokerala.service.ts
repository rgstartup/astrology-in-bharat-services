import { Injectable } from "@nestjs/common";
import { PROKERALA_ROUTES } from "./prokerala.routes";
import { ProkeralaFetchService } from "./fetch.service";
import {
  BirthDetailsResponse,
  ChoghadiyaResponse,
  ChoghadiyaTiming,
  DailyHoroscopeResponse,
  FestivalsResponse,
  KundliMatchingAdvancedResponse,
  KundliMatchingResponse,
  MangalDoshaAdvancedResponse,
  PanchangAdvancedResponse,
  PlanetPositionsResponse,
} from "./contracts/prokerala-api.contracts";

export interface ProkeralaPersonParam {
  datetime: string;
  location?: {
    lat: string | number;
    lon: string | number;
    tz: string | number;
  };
  lat?: string | number;
  lon?: string | number;
  tz?: string | number;
}

@Injectable()
export class ProkeralaService {
  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async getGunaMilan(
    girl: ProkeralaPersonParam,
    boy: ProkeralaPersonParam,
  ): Promise<KundliMatchingResponse> {
    const params = new URLSearchParams({
      ayanamsa: "1", // Lahiri
      girl_dob: girl.datetime,
      girl_coordinates: `${girl.location?.lat || girl.lat || ""},${girl.location?.lon || girl.lon || ""}`,
      girl_timezone: (girl.location?.tz || girl.tz || "").toString(),
      boy_dob: boy.datetime,
      boy_coordinates: `${boy.location?.lat || boy.lat || ""},${boy.location?.lon || boy.lon || ""}`,
      boy_timezone: (boy.location?.tz || boy.tz || "").toString(),
    });

    return this.fetchService.fetch<KundliMatchingResponse>(
      `${PROKERALA_ROUTES.kundliMatching}?${params.toString()}`,
    );
  }

  async getDailyHoroscope(
    sign: string,
    lang: string = "en",
  ): Promise<DailyHoroscopeResponse> {
    const todayStr = new Date().toISOString().split("T")[0];
    const cacheKey = `prokerala:daily-horoscope:${sign}:${lang}:${todayStr}`;
    const today = new Date().toISOString();

    const url = `${PROKERALA_ROUTES.dailyHoroscopeAdvanced}?sign=${sign}&datetime=${today}&type=all&lang=${lang}`;

    return this.fetchService.fetch<DailyHoroscopeResponse>(url, { cacheKey });
  }

  async getMangalDosha(params: {
    datetime: string;
    lat: string;
    lon: string;
    lang?: string;
  }): Promise<MangalDoshaAdvancedResponse> {
    const queryParams = new URLSearchParams({
      ayanamsa: "1",
      datetime: params.datetime,
      coordinates: `${params.lat},${params.lon}`,
      la: params.lang || "en",
    });

    return this.fetchService.fetch<MangalDoshaAdvancedResponse>(
      `${PROKERALA_ROUTES.mangalDoshaAdvanced}?${queryParams.toString()}`,
    );
  }

  async getBirthDetails(params: {
    datetime: string;
    lat: string;
    lon: string;
    ayanamsa?: string;
  }): Promise<BirthDetailsResponse> {
    const queryParams = new URLSearchParams({
      ayanamsa: params.ayanamsa || "1",
      coordinates: `${params.lat},${params.lon}`,
      datetime: params.datetime,
    });

    return this.fetchService.fetch<BirthDetailsResponse>(
      `${PROKERALA_ROUTES.birthDetails}?${queryParams.toString()}`,
    );
  }

  async getPanchang(params: {
    datetime: string;
    lat: string;
    lon: string;
    lang?: string;
  }): Promise<PanchangAdvancedResponse> {
    const dateStr = params.datetime.split("T")[0];
    const cacheKey = `prokerala:panchang:${dateStr}:${params.lat}:${params.lon}:${params.lang || "en"}`;

    const queryParams = new URLSearchParams({
      ayanamsa: "1",
      datetime: params.datetime,
      coordinates: `${params.lat},${params.lon}`,
      la: params.lang || "en",
    });

    return this.fetchService.fetch<PanchangAdvancedResponse>(
      `${PROKERALA_ROUTES.panchangAdvanced}?${queryParams.toString()}`,
      { cacheKey },
    );
  }

  async getPlanetaryPositions(params: {
    datetime: string;
    lat: string;
    lon: string;
    lang?: string;
  }): Promise<PlanetPositionsResponse> {
    const dateStr = params.datetime.split("T")[0];
    const cacheKey = `prokerala:planets:${dateStr}:${params.lat}:${params.lon}:${params.lang || "en"}`;

    const queryParams = new URLSearchParams({
      ayanamsa: "1",
      datetime: params.datetime,
      coordinates: `${params.lat},${params.lon}`,
      la: params.lang || "en",
    });

    return this.fetchService.fetch<PlanetPositionsResponse>(
      `${PROKERALA_ROUTES.planetPosition}?${queryParams.toString()}`,
      { cacheKey },
    );
  }

  async getKundliMatching(
    girl: ProkeralaPersonParam,
    boy: ProkeralaPersonParam,
    ayanamsa: string = "1",
  ): Promise<KundliMatchingAdvancedResponse> {
    const girlLat = girl.lat ?? girl.location?.lat;
    const girlLon = girl.lon ?? girl.location?.lon;
    const girlTz = girl.tz ?? girl.location?.tz ?? "5.5";

    const boyLat = boy.lat ?? boy.location?.lat;
    const boyLon = boy.lon ?? boy.location?.lon;
    const boyTz = boy.tz ?? boy.location?.tz ?? "5.5";

    const params = new URLSearchParams({
      ayanamsa,
      girl_dob: girl.datetime,
      girl_coordinates: `${girlLat},${girlLon}`,
      girl_timezone: girlTz.toString(),
      boy_dob: boy.datetime,
      boy_coordinates: `${boyLat},${boyLon}`,
      boy_timezone: boyTz.toString(),
    });

    return this.fetchService.fetch<KundliMatchingAdvancedResponse>(
      `${PROKERALA_ROUTES.kundliMatchingAdvanced}?${params.toString()}`,
    );
  }

  async getPanchangDaily(params: {
    datetime: string;
    lat: string;
    lon: string;
    lang?: string;
  }): Promise<PanchangAdvancedResponse> {
    const queryParams = new URLSearchParams({
      ayanamsa: "1",
      datetime: params.datetime,
      coordinates: `${params.lat},${params.lon}`,
      la: params.lang || "en",
    });

    const url = `${PROKERALA_ROUTES.panchangAdvanced}?${queryParams.toString()}`;

    return this.fetchService.fetch<PanchangAdvancedResponse>(url);
  }

  // Deprecated: Prokerala API v2 does not support a monthly endpoint.
  // Use getPanchangDaily in a loop instead.
  // eslint-disable-next-line @typescript-eslint/require-await, @typescript-eslint/no-unused-vars
  async getPanchangMonthly(params: {
    datetime: string;
    lat: string;
    lon: string;
    lang?: string;
  }) {
    throw new Error(
      "Monthly endpoint not supported by Prokerala v2 API. Use daily loop instead.",
    );
  }

  async getFestivals(year: number, lang?: string): Promise<FestivalsResponse> {
    const queryParams = new URLSearchParams({
      year: year.toString(),
      la: lang || "en",
    });

    return this.fetchService.fetch<FestivalsResponse>(
      `${PROKERALA_ROUTES.festivals}?${queryParams.toString()}`,
    );
  }

  async getChoghadiya(params: {
    datetime: string;
    lat: string;
    lon: string;
    lang?: string;
    requestedDatetime?: string; // Original requested date for transformation
  }): Promise<ChoghadiyaResponse> {
    const queryParams = new URLSearchParams({
      ayanamsa: "1",
      datetime: params.datetime,
      coordinates: `${params.lat},${params.lon}`,
      la: params.lang || "en",
    });

    const dateStr = params.datetime.split("T")[0];
    const cacheKey = `prokerala:choghadiya:${dateStr}:${params.lat}:${params.lon}:${params.lang || "en"}`;

    const url = `${PROKERALA_ROUTES.choghadiya}?${queryParams.toString()}`;

    const response = await this.fetchService.fetch<ChoghadiyaResponse>(url, {
      cacheKey,
    });

    // In development/sandbox, transform response dates to match requested date
    if (process.env.NODE_ENV !== "production" && params.requestedDatetime && response.data?.muhurat) {
      const requestedDate = new Date(params.requestedDatetime);
      const requestedDateStr = requestedDate.toISOString().split("T")[0];

      response.data.muhurat = response.data.muhurat.map((period: ChoghadiyaTiming) => {
        const startDate = new Date(period.start);
        const endDate = new Date(period.end);

        // Preserve the time portion, replace with requested date
        const startTimeStr = startDate.toISOString().split("T")[1];
        const endTimeStr = endDate.toISOString().split("T")[1];

        return {
          ...period,
          start: `${requestedDateStr}T${startTimeStr}`,
          end: `${requestedDateStr}T${endTimeStr}`,
        };
      });
    }

    return response;
  }
}
