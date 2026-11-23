import { Injectable } from "@nestjs/common";
import { ProkeralaFetchService } from "@/external/prokerala/fetch.service";
import { PROKERALA_ROUTES } from "@/external/prokerala/prokerala.routes";
import {
  FestivalsResponse,
} from "@/external/prokerala/contracts/prokerala-api.contracts";

/**
 * Use case: fetch festivals for a year.
 *
 * No caching.
 */
@Injectable()
export class GetFestivalsUseCase {
  constructor(private readonly fetchService: ProkeralaFetchService) {}

  async execute(params: {
    year: number;
    lang?: string;
  }): Promise<FestivalsResponse> {
    const { year, lang = "en" } = params;

    const url = `${PROKERALA_ROUTES.festivals}?${new URLSearchParams({
      year: year.toString(),
      la: lang,
    }).toString()}`;

    return this.fetchService.fetch<FestivalsResponse>(url);
  }
}
