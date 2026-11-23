import { Injectable } from "@nestjs/common";
import { ProkeralaFetchService } from "@/external/prokerala/fetch.service";
import { PROKERALA_ROUTES } from "@/external/prokerala/prokerala.routes";
import {
  BirthDetailsResponse,
} from "@/external/prokerala/contracts/prokerala-api.contracts";

export interface BirthDetailsParams {
  datetime: string;
  lat: string;
  lon: string;
  ayanamsa?: string;
}

/**
 * Use case: fetch birth details (nakshatra, rasi, zodiac) for a birth date/location.
 *
 * No caching.
 */
@Injectable()
export class GetBirthDetailsUseCase {
  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async execute(params: BirthDetailsParams): Promise<BirthDetailsResponse> {
    const { datetime, lat, lon, ayanamsa = "1" } = params;

    const url = `${PROKERALA_ROUTES.birthDetails}?${new URLSearchParams({
      ayanamsa,
      coordinates: `${lat},${lon}`,
      datetime,
    }).toString()}`;

    return this.fetchService.fetch<BirthDetailsResponse>(url);
  }
}
