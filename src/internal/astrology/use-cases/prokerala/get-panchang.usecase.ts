import { Injectable } from "@nestjs/common";
import { ProkeralaFetchService } from "@/external/prokerala/fetch.service";
import { PROKERALA_ROUTES } from "@/external/prokerala/prokerala.routes";
import {
  PanchangAdvancedResponse,
} from "@/external/prokerala/contracts/prokerala-api.contracts";

/**
 * Use case: fetch panchang (astrological almanac) for a date/location.
 *
 * Cached response: `prokerala:panchang:{date}:{lat}:{lon}:{lang}`.
 */
@Injectable()
export class GetPanchangUseCase {
  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async execute(params: {
    datetime: string;
    lat: string;
    lon: string;
    lang?: string;
  }): Promise<PanchangAdvancedResponse> {
    const { datetime, lat, lon, lang = "en" } = params;
    const dateStr = datetime.split("T")[0];
    const cacheKey = `prokerala:panchang:${dateStr}:${lat}:${lon}:${lang}`;

    const url = `${PROKERALA_ROUTES.panchangAdvanced}?${new URLSearchParams({
      ayanamsa: "1",
      datetime,
      coordinates: `${lat},${lon}`,
      la: lang,
    }).toString()}`;

    return this.fetchService.fetch<PanchangAdvancedResponse>(url, {
      cacheKey,
    });
  }
}
