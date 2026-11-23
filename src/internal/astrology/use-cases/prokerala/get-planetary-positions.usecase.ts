import { Injectable } from "@nestjs/common";
import { ProkeralaFetchService } from "@/external/prokerala/fetch.service";
import { PROKERALA_ROUTES } from "@/external/prokerala/prokerala.routes";
import {
  PlanetPositionsResponse,
} from "@/external/prokerala/contracts/prokerala-api.contracts";

/**
 * Use case: fetch planetary positions for a date/location.
 *
 * Cached response: `prokerala:planets:{date}:{lat}:{lon}:{lang}`.
 */
@Injectable()
export class GetPlanetaryPositionsUseCase {
  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async execute(params: {
    datetime: string;
    lat: string;
    lon: string;
    lang?: string;
  }): Promise<PlanetPositionsResponse> {
    const { datetime, lat, lon, lang = "en" } = params;
    const dateStr = datetime.split("T")[0];
    const cacheKey = `prokerala:planets:${dateStr}:${lat}:${lon}:${lang}`;

    const url = `${PROKERALA_ROUTES.planetPosition}?${new URLSearchParams({
      ayanamsa: "1",
      datetime,
      coordinates: `${lat},${lon}`,
      la: lang,
    }).toString()}`;

    return this.fetchService.fetch<PlanetPositionsResponse>(url, {
      cacheKey,
    });
  }
}
