import { defineSecret } from 'firebase-functions/params';

export const tmdbApiToken = defineSecret('TMDB_API_TOKEN');

export const TMDB_BASE_URL = 'https://api.themoviedb.org/3';
export const TMDB_IMAGE_BASE_URL = 'https://image.tmdb.org/t/p';
export const TMDB_POSTER_SIZE = 'w500';
export const TMDB_BACKDROP_SIZE = 'w1280';
export const TMDB_PROFILE_SIZE = 'w185';
export const TMDB_LOGO_SIZE = 'w92';

export const TMDB_DEFAULT_LANGUAGE = 'en-US';
export const TMDB_DEFAULT_REGION = 'IN';
export const TMDB_MAX_PAGE = 500;
export const TMDB_MAX_CAST_MEMBERS = 10;
export const TMDB_MAX_PROVIDERS_PER_BUCKET = 8;
export const TMDB_MAX_RECOMMENDATIONS = 12;
export const TMDB_REQUEST_TIMEOUT_MS = 8_000;

export const TMDB_CACHE_TTL_MS = {
  genres: 24 * 60 * 60 * 1000,
  trending: 30 * 60 * 1000,
  popular: 30 * 60 * 1000,
  top_rated: 60 * 60 * 1000,
  now_playing: 20 * 60 * 1000,
  upcoming: 30 * 60 * 1000,
  discover: 10 * 60 * 1000,
  search: 10 * 60 * 1000,
  details: 60 * 60 * 1000,
} as const;

export const TMDB_CACHE_MAX_ENTRIES = 250;

export const TMDB_RATE_LIMIT = {
  maxRequests: 60,
  windowMs: 60 * 1000,
} as const;

const PLACEHOLDER_TOKEN = 'your_tmdb_v4_read_access_token_here';

export function resolveTmdbRuntimeMode(rawToken: string | undefined): {
  useFixtures: boolean;
  token: string | null;
} {
  const token = rawToken?.trim() ?? '';
  const hasRealToken = token.length > 0 && token !== PLACEHOLDER_TOKEN;
  const isEmulator = process.env.FUNCTIONS_EMULATOR === 'true';
  const explicitFixtures = process.env.TMDB_USE_FIXTURES === 'true';
  const explicitRealOnly = process.env.TMDB_USE_FIXTURES === 'false';

  if (explicitFixtures && isEmulator) {
    return { useFixtures: true, token: hasRealToken ? token : null };
  }

  if (hasRealToken) {
    return { useFixtures: false, token };
  }

  // Only allow automatic fixture fallback inside the local Firebase emulator.
  // Production/non-emulator runtimes MUST fail fast if TMDB_API_TOKEN is missing.
  if (isEmulator && !explicitRealOnly) {
    return { useFixtures: true, token: null };
  }

  return { useFixtures: false, token: null };
}
