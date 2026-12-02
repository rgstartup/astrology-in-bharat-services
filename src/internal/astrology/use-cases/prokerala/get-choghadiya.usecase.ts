import { Injectable } from "@nestjs/common";
import { ProkeralaService } from "@/external/prokerala/prokerala.service";
import { ChoghadiyaResponse } from "@/external/prokerala/contracts/prokerala-api.contracts";

/**
 * Use case: fetch Choghadiya (auspicious/inauspicious periods) for a date/location.
 *
 * Delegates to ProkeralaService.getChoghadiya, which calls the Prokerala
 * /v2/astrology/choghadiya endpoint.
 *
 * In development/sandbox, Prokerala only accepts January 1st for datetime
 * (any time and any year). We call the API with Jan 1 but transform the
 * response to use the requested date while preserving times.
 */
@Injectable()
export class GetChoghadiyaUseCase {
  constructor(private readonly prokeralaService: ProkeralaService) {}

  /**
   * @param params datetime, lat, lon, lang?
   * @returns ChoghadiyaResponse from Prokerala ({ status, data: { muhurat: [...] } })
   * @throws when the upstream Prokerala API fails
   */
  async execute(params: {
    datetime: string;
    lat: string;
    lon: string;
    lang?: string;
  }): Promise<ChoghadiyaResponse> {
    const { datetime, lat, lon, lang } = params;

    // Prokerala sandbox restriction: only January 1st is accepted for datetime.
    // Use Jan 1 of the requested year for the API call.
    const requestedDate = new Date(datetime);
    const sandboxDatetime = `${requestedDate.getFullYear()}-01-01T00:00:00Z`;

    return this.prokeralaService.getChoghadiya({
      datetime: sandboxDatetime,
      lat,
      lon,
      lang,
      requestedDatetime: datetime, // Pass original requested date for transformation
    });
  }
}