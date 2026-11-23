import { Injectable } from "@nestjs/common";
import { ProkeralaFetchService } from "@/external/prokerala/fetch.service";
import { PROKERALA_ROUTES } from "@/external/prokerala/prokerala.routes";
import {
  MangalDoshaAdvancedResponse,
} from "@/external/prokerala/contracts/prokerala-api.contracts";

export interface MangalDoshaParams {
  datetime: string;
  lat: string;
  lon: string;
  lang?: string;
}

/**
 * Use case: fetch Mangal Dosha (Manglik check) for a birth date/location.
 *
 * No caching.
 */
@Injectable()
export class GetMangalDoshaUseCase {
  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async execute(params: MangalDoshaParams): Promise<MangalDoshaAdvancedResponse> {
    const { datetime, lat, lon, lang = "en" } = params;

    const url = `${PROKERALA_ROUTES.mangalDoshaAdvanced}?${new URLSearchParams({
      ayanamsa: "1",
      datetime,
      coordinates: `${lat},${lon}`,
      la: lang,
    }).toString()}`;

    return this.fetchService.fetch<MangalDoshaAdvancedResponse>(url);
  }
}
