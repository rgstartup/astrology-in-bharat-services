export const PROKERALA_BASE_URL = "https://api.prokerala.com";

export const PROKERALA_ROUTES = {
  token: `${PROKERALA_BASE_URL}/token`,
  kundliMatching: `${PROKERALA_BASE_URL}/v2/astrology/kundli-matching`,
  kundliMatchingAdvanced: `${PROKERALA_BASE_URL}/v2/astrology/kundli-matching/advanced`,
  dailyHoroscopeAdvanced: `${PROKERALA_BASE_URL}/v2/horoscope/daily/advanced`,
  mangalDoshaAdvanced: `${PROKERALA_BASE_URL}/v2/astrology/mangal-dosha/advanced`,
  birthDetails: `${PROKERALA_BASE_URL}/v2/astrology/birth-details`,
  panchangAdvanced: `${PROKERALA_BASE_URL}/v2/astrology/panchang/advanced`,
  planetPosition: `${PROKERALA_BASE_URL}/v2/astrology/planet-position`,
  festivals: `${PROKERALA_BASE_URL}/v2/astrology/festivals`,
  choghadiya: `${PROKERALA_BASE_URL}/v2/astrology/choghadiya`,
} as const;
