import {
  Injectable,
  Logger,
} from "@nestjs/common";
import { ProkeralaFetchService } from "@/external/prokerala/fetch.service";
import { PROKERALA_ROUTES } from "@/external/prokerala/prokerala.routes";
import {
  PanchangAdvancedResponse,
} from "@/external/prokerala/contracts/prokerala-api.contracts";

export interface PanchangDailyParams {
  datetime: string;
  lat: string;
  lon: string;
  lang?: string;
}

/**
 * Use case: fetch daily panchang.
 *
 * No caching. Retry with exponential backoff (default 3 attempts) is handled
 * by ProkeralaFetchService.
 */
@Injectable()
export class GetPanchangDailyUseCase {
  private readonly logger = new Logger(GetPanchangDailyUseCase.name);

  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async execute(
    params: PanchangDailyParams,
  ): Promise<PanchangAdvancedResponse> {
    const { datetime, lat, lon, lang = "en" } = params;

    const url = `${PROKERALA_ROUTES.panchangAdvanced}?${new URLSearchParams({
      ayanamsa: "1",
      datetime,
      coordinates: `${lat},${lon}`,
      la: lang,
    }).toString()}`;

    return this.fetchService.fetch<PanchangAdvancedResponse>(url);
  }
}
