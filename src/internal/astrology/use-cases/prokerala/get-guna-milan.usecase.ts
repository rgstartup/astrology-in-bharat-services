import { Injectable } from "@nestjs/common";
import { ProkeralaFetchService } from "@/external/prokerala/fetch.service";
import { PROKERALA_ROUTES } from "@/external/prokerala/prokerala.routes";
import {
  KundliMatchingResponse,
} from "@/external/prokerala/contracts/prokerala-api.contracts";

export interface GunaMilanParams {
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
}

/**
 * Use case: fetch Guna Milan (marriage compatibility) for a girl/boy pair.
 *
 * No caching.
 */
@Injectable()
export class GetGunaMilanUseCase {
  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async execute(params: GunaMilanParams): Promise<KundliMatchingResponse> {
    const { girl, boy } = params;

    const girlLat = girl.lat ?? girl.location?.lat ?? "";
    const girlLon = girl.lon ?? girl.location?.lon ?? "";
    const girlTz = (girl.tz ?? girl.location?.tz ?? "").toString();
    const boyLat = boy.lat ?? boy.location?.lat ?? "";
    const boyLon = boy.lon ?? boy.location?.lon ?? "";
    const boyTz = (boy.tz ?? boy.location?.tz ?? "").toString();

    const queryParams = new URLSearchParams({
      ayanamsa: "1",
      girl_dob: girl.datetime,
      girl_coordinates: `${girlLat},${girlLon}`,
      girl_timezone: girlTz,
      boy_dob: boy.datetime,
      boy_coordinates: `${boyLat},${boyLon}`,
      boy_timezone: boyTz,
    });

    const url = `${PROKERALA_ROUTES.kundliMatching}?${queryParams.toString()}`;

    return this.fetchService.fetch<KundliMatchingResponse>(url);
  }
}
