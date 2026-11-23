import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PROKERALA_ROUTES } from "./prokerala.routes";

/**
 * Dedicated class responsible for the full Prokerala API request lifecycle:
 * token rotation, cache get/set, and the HTTP fetch call with Bearer auth.
 *
 * All ProkeralaService methods delegate to `fetch()` so token and cache
 * checking happen in one place.
 */
@Injectable()
export class ProkeralaAuthService {
  private accessToken: string | null = null;
  private tokenExpiry: number | null = null;

  // Rotate the access token 5 minutes before it actually expires.
  private readonly TOKEN_REFRESH_BUFFER_SECONDS = 5 * 60; // 300s

  private readonly logger = new Logger(ProkeralaAuthService.name);

  constructor(private configService: ConfigService) {}

  async getAccessToken(): Promise<string> {
    if (this.accessToken && this.tokenExpiry && Date.now() < this.tokenExpiry) {
      return this.accessToken;
    }

    const clientId = this.configService.get<string>("PROKERALA_CLIENT_ID");
    const clientSecret = this.configService.get<string>(
      "PROKERALA_CLIENT_SECRET",
    );

    if (!clientId || !clientSecret) {
      throw new InternalServerErrorException(
        "Prokerala API credentials not configured",
      );
    }

    const response = await fetch(PROKERALA_ROUTES.token, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        client_id: clientId,
        client_secret: clientSecret,
      }),
    });

    if (!response.ok) {
      const error = (await response.json()) as Record<string, unknown>;
      console.error("[ProkeralaAuthService] Auth Error:", error);
      throw new InternalServerErrorException(
        "Failed to authenticate with Prokerala API",
      );
    }

    const data = (await response.json()) as {
      access_token: string;
      expires_in: number;
    };
    this.accessToken = data.access_token;
    this.tokenExpiry =
      Date.now() + (data.expires_in - this.TOKEN_REFRESH_BUFFER_SECONDS) * 1000;

    if (!this.accessToken) {
      throw new InternalServerErrorException(
        "No access token received from Prokerala API",
      );
    }

    return this.accessToken;
  }
}
