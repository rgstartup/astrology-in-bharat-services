/**
 * Prokerala Astrology API v2 contracts.
 *
 * Derived from https://api.prokerala.com/spec/astrology.v2.yaml (OpenAPI 3.0)
 *
 * All endpoints return a consistent envelope: { status: string; data: T }
 * where `status` is "ok" on success.
 */

// ─────────────────────────────────────────────────────────────────────────────
// Shared / base types
// ─────────────────────────────────────────────────────────────────────────────

export interface ProkeralaApiResponse<T> {
  status: string;
  data: T;
}

export interface Lord {
  id: number;
  name: string;
  vedic_name: string;
}

export interface Nakshatra {
  id: number;
  name: string;
  lord: Lord;
  pada: number;
}

export interface Rasi {
  id: number;
  name: string;
  lord: Lord;
}

export interface Zodiac {
  id: number;
  name: string;
}

export interface Message {
  type: string | null;
  description: string;
}

export interface Timing {
  start: string; // ISO 8601 date-time
  end: string; // ISO 8601 date-time
}

export interface Muhurat {
  id: number;
  name: string;
  type: string;
  period: Timing[];
}

export interface MuhuratResult {
  muhurat: Muhurat[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Kundli / Guna Milan
// ─────────────────────────────────────────────────────────────────────────────

export interface GunaMilanKoot {
  varna: string;
  vasya: string;
  tara: string;
  yoni: string;
  graha_maitri: string;
  gana: string;
  bhakoot: string;
  nadi: string;
}

export interface GunaMilanProfileInfo {
  koot: GunaMilanKoot;
  nakshatra: Nakshatra;
  rasi: Rasi;
}

export interface GunaMilanGunaCheck {
  id: number;
  name: string;
  girl_koot: string;
  boy_koot: string;
  maximum_points: number;
  obtained_points: number;
  description: string;
}

export interface GunaMilanAdvanced {
  total_points: number;
  maximum_points: number;
  guna: GunaMilanGunaCheck[]; // exactly 8 items
}

export interface GunaMilan {
  total_points: number;
  maximum_points: number;
}

export interface GunaMilanMangalDosha {
  has_dosha: boolean;
  has_exception: boolean;
  dosha_type: string | null;
  description: string;
}

export interface KundliMatching {
  girl_info: GunaMilanProfileInfo;
  boy_info: GunaMilanProfileInfo;
  message: Message;
  guna_milan: GunaMilan;
}

export interface KundliMatchingAdvanced {
  girl_info: GunaMilanProfileInfo;
  boy_info: GunaMilanProfileInfo;
  message: Message;
  guna_milan: GunaMilanAdvanced;
  girl_mangal_dosha_details: GunaMilanMangalDosha;
  boy_mangal_dosha_details: GunaMilanMangalDosha;
  exceptions: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Panchang
// ─────────────────────────────────────────────────────────────────────────────

export interface NakshatraTiming {
  id: number;
  name: string;
  lord: Lord;
  start: string;
  end: string;
}

export interface TithiTiming {
  id: number;
  index: number;
  name: string;
  paksha: string;
  start: string;
  end: string;
}

export interface KaranaTiming {
  index: number;
  id: number;
  name: string;
  start: string;
  end: string;
}

export interface YogaTiming {
  id: number;
  name: string;
  start: string;
  end: string;
}

export interface Panchang {
  vaara: string;
  nakshatra: NakshatraTiming[];
  tithi: TithiTiming[];
  karana: KaranaTiming[];
  yoga: YogaTiming[];
  sunrise: string;
  sunset: string;
  moonrise: string;
  moonset: string;
}

export interface PanchangAdvanced extends Panchang {
  auspicious_period: Muhurat[];
  inauspicious_period: Muhurat[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Birth Details
// ─────────────────────────────────────────────────────────────────────────────

export interface NakshatraAdditionalInfo {
  deity: string;
  ganam: string;
  symbol: string;
  animal_sign: string;
  nadi: string;
  color: string;
  best_direction: string;
  syllables: string;
  birth_stone: string;
  gender: string;
  planet: string;
  enemy_yoni: string;
}

export interface BirthDetails {
  nakshatra: Nakshatra;
  chandra_rasi: Rasi;
  soorya_rasi: Rasi;
  zodiac: Zodiac;
  additional_info: NakshatraAdditionalInfo;
}

// ─────────────────────────────────────────────────────────────────────────────
// Mangal Dosha
// ─────────────────────────────────────────────────────────────────────────────

export interface MangalDosha {
  has_dosha: boolean;
  description: string;
}

export interface MangalDoshaAdvanced {
  has_dosha: boolean;
  description: string;
  has_exception: boolean;
  type: string | null;
  exceptions: string[];
  remedies: string[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Kundli (Full Horoscope)
// ─────────────────────────────────────────────────────────────────────────────

export interface PlanetPosition {
  id: number;
  name: string;
  longitude: number;
  is_retrograde: boolean;
  position: number;
  degree: number;
  rasi: Rasi;
}

export interface KundliYoga {
  name: string;
  has_yoga: boolean;
  description: string;
}

export interface KundliYogaDetails {
  name: string;
  description: string;
}

export interface KundliYogaDetailsAdvanced {
  name: string;
  description: string;
  yoga_list: KundliYoga[];
}

export interface PratyantarDasha {
  id: number;
  name: string;
  start: string;
  end: string;
}

export interface AntarDasha {
  id: number;
  name: string;
  start: string;
  end: string;
  pratyantardasha: PratyantarDasha[];
}

export interface VimsottariDasha {
  id: number;
  name: string;
  start: string;
  end: string;
  antardasha: AntarDasha[];
}

export interface DashaBalance {
  lord: Lord;
  duration: string;
  description: string;
}

export interface Kundli {
  nakshatra_details: BirthDetails;
  mangal_dosha: MangalDosha;
  yoga_details: KundliYogaDetails[];
}

export interface KundliAdvanced {
  nakshatra_details: BirthDetails;
  mangal_dosha: MangalDoshaAdvanced;
  yoga_details: KundliYogaDetailsAdvanced[];
  dasha_periods: VimsottariDasha[];
  dasha_balance: DashaBalance;
}

// ─────────────────────────────────────────────────────────────────────────────
// Porutham (Marriage Matching)
// ─────────────────────────────────────────────────────────────────────────────

export interface PoruthamProfileInfo {
  nakshatra: Nakshatra;
  rasi: Rasi;
}

export interface PoruthamCheck {
  id: number;
  name: string;
  has_porutham: boolean;
}

export interface PoruthamCheckAdvanced {
  id: number;
  name: string;
  has_porutham: boolean;
  porutham_status: string | null;
  points: number;
  description: string;
}

export interface NakshatraPorutham {
  maximum_points: number;
  obtained_points: number;
  message: Message;
  matches: PoruthamCheck[];
}

export interface NakshatraPoruthamAdvanced {
  maximum_points: number;
  obtained_points: number;
  message: Message;
  matches: PoruthamCheckAdvanced[];
}

export interface ThirumanaPorutham {
  maximum_points: number;
  obtained_points: number;
  message: Message;
  matches: PoruthamCheck[];
}

export interface ThirumanaPoruthamAdvanced {
  maximum_points: number;
  obtained_points: number;
  message: Message;
  matches: PoruthamCheckAdvanced[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Periods (Auspicious / Inauspicious)
// ─────────────────────────────────────────────────────────────────────────────

export interface ChoghadiyaTiming {
  id: number;
  name: string;
  type: string;
  vela: string | null;
  is_day: boolean;
  start: string;
  end: string;
}

export interface ChoghadiyaResult {
  muhurat: ChoghadiyaTiming[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Papa Samyam
// ─────────────────────────────────────────────────────────────────────────────

export interface PapaPlanetDosha {
  id: number;
  name: string;
  position: number;
  has_dosha: boolean;
}

export interface PapaPlanet {
  name: string;
  planet_dosha: PapaPlanetDosha[];
}

export interface PapaSamyam {
  total_points: number;
  papa_samyam: {
    papa_planet: PapaPlanet[];
  };
}

export interface PapaSamyamCheck {
  girl_papasamyam: PapaSamyam;
  boy_papasamyam: PapaSamyam;
  message: Message;
}

// ─────────────────────────────────────────────────────────────────────────────
// Sade Sati
// ─────────────────────────────────────────────────────────────────────────────

export interface SadeSatiTransit {
  saturn_sign: string;
  phase: string;
  start: string; // DateTime
  end: string; // DateTime
  is_retrograde: string | null;
  description: string;
}

export interface SadeSati {
  is_in_sade_sati: boolean;
  transit_phase: string | null;
  description: string;
}

export interface SadeSatiAdvanced extends SadeSati {
  transits: SadeSatiTransit[];
}

// ─────────────────────────────────────────────────────────────────────────────
// Kaal Sarp Dosha
// ─────────────────────────────────────────────────────────────────────────────

export interface KaalSarpDosha {
  type: string | null;
  dosha_type: string | null;
  has_dosha: boolean;
  description: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Token
// ─────────────────────────────────────────────────────────────────────────────

export interface ProkeralaTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

// ─────────────────────────────────────────────────────────────────────────────
// Top-level endpoint response envelopes (status + data)
// ─────────────────────────────────────────────────────────────────────────────

export interface KundliMatchingResponse extends ProkeralaApiResponse<KundliMatching> {}
export interface KundliMatchingAdvancedResponse extends ProkeralaApiResponse<KundliMatchingAdvanced> {}

export interface PanchangResponse extends ProkeralaApiResponse<Panchang> {}
export interface PanchangAdvancedResponse extends ProkeralaApiResponse<PanchangAdvanced> {}

export interface BirthDetailsResponse extends ProkeralaApiResponse<BirthDetails> {}

export interface MangalDoshaResponse extends ProkeralaApiResponse<MangalDosha> {}
export interface MangalDoshaAdvancedResponse extends ProkeralaApiResponse<MangalDoshaAdvanced> {}

export interface KundliResponse extends ProkeralaApiResponse<Kundli> {}
export interface KundliAdvancedResponse extends ProkeralaApiResponse<KundliAdvanced> {}

export interface NakshatraPoruthamResponse extends ProkeralaApiResponse<NakshatraPorutham> {}
export interface NakshatraPoruthamAdvancedResponse extends ProkeralaApiResponse<NakshatraPoruthamAdvanced> {}

export interface ThirumanaPoruthamResponse extends ProkeralaApiResponse<ThirumanaPorutham> {}
export interface ThirumanaPoruthamAdvancedResponse extends ProkeralaApiResponse<ThirumanaPoruthamAdvanced> {}

export interface AuspiciousPeriodResponse extends ProkeralaApiResponse<MuhuratResult> {}
export interface InauspiciousPeriodResponse extends ProkeralaApiResponse<MuhuratResult> {}

export interface ChoghadiyaResponse extends ProkeralaApiResponse<ChoghadiyaResult> {}

export interface PapaSamyamResponse extends ProkeralaApiResponse<PapaSamyamCheck> {}

export interface SadeSatiResponse extends ProkeralaApiResponse<SadeSati> {}
export interface SadeSatiAdvancedResponse extends ProkeralaApiResponse<SadeSatiAdvanced> {}

export interface KaalSarpDoshaResponse extends ProkeralaApiResponse<KaalSarpDosha> {}

// ─────────────────────────────────────────────────────────────────────────────
// Daily Horoscope (no dedicated schema in OpenAPI spec)
// ─────────────────────────────────────────────────────────────────────────────

export interface DailyHoroscope {
  sign: string;
  datetime: string;
  horoscope: string;
  love: string;
  health: string;
  career: string;
  money: string;
  family: string;
}

export interface DailyHoroscopeResponse extends ProkeralaApiResponse<DailyHoroscope> {}

// ─────────────────────────────────────────────────────────────────────────────
// Planet Positions (array of PlanetPosition)
// ─────────────────────────────────────────────────────────────────────────────

export interface PlanetPositionsResponse extends ProkeralaApiResponse<
  PlanetPosition[]
> {}

// ─────────────────────────────────────────────────────────────────────────────
// Festivals (array of festival items)
// ─────────────────────────────────────────────────────────────────────────────

export interface Festival {
  name: string;
  datetime: string;
  type: string | null;
  description: string | null;
}

export interface FestivalsResponse extends ProkeralaApiResponse<Festival[]> {}

// ─────────────────────────────────────────────────────────────────────────────
// Request parameter types (for request building, not responses)
// ─────────────────────────────────────────────────────────────────────────────

export interface ProkeralaPersonParam {
  datetime: string; // ISO 8601
  location?: {
    lat: string | number;
    lon: string | number;
    tz: string | number;
  };
  lat?: string | number;
  lon?: string | number;
  tz?: string | number;
}

export interface KundliMatchingRequest {
  ayanamsa: number;
  girl_coordinates: string;
  girl_dob: string;
  boy_coordinates: string;
  boy_dob: string;
  la?: "en" | "hi" | "ta" | "te" | "ml" | "kn" | "bn" | "mr" | "gu" | "pa";
}

export interface PanchangRequest {
  ayanamsa: number;
  coordinates: string;
  datetime: string;
  la?: string;
}

export interface BirthDetailsRequest {
  datetime: string;
  lat: string | number;
  lon: string | number;
  ayanamsa?: string;
}

export interface MangalDoshaRequest {
  datetime: string;
  lat: string | number;
  lon: string | number;
  lang?: string;
}

export interface PoruthamRequest {
  girl_nakshatra: number;
  girl_nakshatra_pada: number;
  boy_nakshatra: number;
  boy_nakshatra_pada: number;
  la?: string;
}
