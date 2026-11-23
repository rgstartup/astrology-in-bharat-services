import { Injectable } from "@nestjs/common";
import { ProkeralaFetchService } from "@/external/prokerala/fetch.service";
import { PROKERALA_ROUTES } from "@/external/prokerala/prokerala.routes";
import {
  KundliMatchingAdvancedResponse,
} from "@/external/prokerala/contracts/prokerala-api.contracts";

export interface KundliMatchingParams {
  girl: {
    datetime: string;
    lat?: string | number;
    lon?: string | number;
    tz?: string | number;
    location?: { lat: string | number; lon: string | number; tz: string | number };
  };
  boy: {
    datetime: string;
    lat?: string | number;
    lon?: string | number;
    tz?: string | number;
    location?: { lat: string | number; lon: string | number; tz: string | number };
  };
  ayanamsa?: string;
}

/**
 * Use case: fetch advanced Kundli matching (Guna Milan + Mangal Dosha details).
 *
 * No caching.
 */
@Injectable()
export class GetKundliMatchingUseCase {
  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async execute(params: {
    girl: KundliMatchingParams["girl"];
    boy: KundliMatchingParams["boy"];
    ayanamsa?: string;
  }): Promise<KundliMatchingAdvancedResponse> {
    const { girl, boy, ayanamsa = "1" } = params;

    const girlLat = girl.lat ?? girl.location?.lat ?? "";
    const girlLon = girl.lon ?? girl.location?.lon ?? "";
    const girlTz = (girl.tz ?? girl.location?.tz ?? "5.5").toString();
    const boyLat = boy.lat ?? boy.location?.lat ?? "";
    const boyLon = boy.lon ?? boy.location?.lon ?? "";
    const boyTz = (boy.tz ?? boy.location?.tz ?? "5.5").toString();

    const queryParams = new URLSearchParams({
      ayanamsa,
      girl_dob: girl.datetime,
      girl_coordinates: `${girlLat},${girlLon}`,
      girl_timezone: girlTz,
      boy_dob: boy.datetime,
      boy_coordinates: `${boyLat},${boyLon}`,
      boy_timezone: boyTz,
    });

    const url = `${PROKERALA_ROUTES.kundliMatchingAdvanced}?${queryParams.toString()}`;

    return this.fetchService.fetch<KundliMatchingAdvancedResponse>(url);
  }
}
