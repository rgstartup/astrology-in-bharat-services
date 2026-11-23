import { Injectable } from "@nestjs/common";
import { ProkeralaFetchService } from "@/external/prokerala/fetch.service";
import { PROKERALA_ROUTES } from "@/external/prokerala/prokerala.routes";
import {
  DailyHoroscopeResponse,
} from "@/external/prokerala/contracts/prokerala-api.contracts";

/**
 * Use case: fetch daily horoscope for a zodiac sign.
 *
 * Cached response: `prokerala:daily-horoscope:{sign}:{lang}:{date}`.
 */
@Injectable()
export class GetDailyHoroscopeUseCase {
  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async execute(params: {
    sign: string;
    lang?: string;
  }): Promise<DailyHoroscopeResponse> {
    const { sign, lang = "en" } = params;
    const todayStr = new Date().toISOString().split("T")[0];
    const cacheKey = `prokerala:daily-horoscope:${sign}:${lang}:${todayStr}`;

    const url = `${PROKERALA_ROUTES.dailyHoroscopeAdvanced}?sign=${sign}&datetime=${todayStr}&type=all&lang=${lang}`;

    return this.fetchService.fetch<DailyHoroscopeResponse>(url, {
      cacheKey,
    });
  }
}
