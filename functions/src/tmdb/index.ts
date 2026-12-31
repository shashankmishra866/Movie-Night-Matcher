import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';

import {
  buildDiscoverCacheKey,
  buildMovieDetailsCacheKey,
  buildMovieListCacheKey,
  buildSearchCacheKey,
  buildTrendingCacheKey,
  tmdbCache,
} from './cache.js';
import { fetchTmdbJson } from './client.js';
import {
  resolveTmdbRuntimeMode,
  TMDB_CACHE_TTL_MS,
  TMDB_DEFAULT_REGION,
  tmdbApiToken,
} from './config.js';
import {
  FIXTURE_GENRES,
  getFixtureDiscoverMovies,
  getFixtureMovieDetails,
  getFixtureMovieList,
  getFixtureSearchMovies,
  getFixtureTrendingMovies,
} from './fixtures.js';
import {
  normalizeMovieDetails,
  normalizePaginatedMovies,
} from './normalizer.js';
import { tmdbRateLimiter } from './rateLimit.js';
import {
  discoverMoviesInputSchema,
  getMovieDetailsInputSchema,
  getMovieListInputSchema,
  getTrendingMoviesInputSchema,
  searchMoviesInputSchema,
  tmdbGenresPayloadSchema,
  tmdbMovieDetailsPayloadSchema,
  tmdbPaginatedMoviesPayloadSchema,
} from './schemas.js';
import type {
  GenresResponse,
  MovieDetailsResponse,
  MovieListCategory,
  PaginatedMovies,
} from './types.js';

function requireAuthUid(request: CallableRequest<unknown>): string {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to browse movies.');
  }
  return uid;
}

function parseInput<T>(schema: { safeParse: (data: unknown) => { success: true; data: T } | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } } }, raw: unknown): T {
  const result = schema.safeParse(raw ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Invalid request.';
    throw new HttpsError('invalid-argument', message);
  }
  return result.data;
}

function getRuntimeOrThrow(): { useFixtures: boolean; token: string | null } {
  const mode = resolveTmdbRuntimeMode(tmdbApiToken.value());
  if (!mode.useFixtures && !mode.token) {
    throw new HttpsError(
      'failed-precondition',
      'TMDB_API_TOKEN is not configured. Add a token in functions/.secret.local or run in the local emulator for offline fixtures.',
    );
  }
  return mode;
}

const CALLABLE_OPTIONS = {
  secrets: [tmdbApiToken],
  maxInstances: 5,
};

export const tmdbGetGenres = onCall(CALLABLE_OPTIONS, async (request): Promise<GenresResponse> => {
  const uid = requireAuthUid(request);
  tmdbRateLimiter.consume(uid);

  const mode = getRuntimeOrThrow();
  if (mode.useFixtures) {
    return { genres: FIXTURE_GENRES, source: 'fixture' };
  }

  const cacheKey = 'genres:en-US';
  const cached = tmdbCache.get(cacheKey) as GenresResponse | undefined;
  if (cached) {
    return { ...cached, source: 'cache' };
  }

  const raw = await fetchTmdbJson({ path: '/genre/movie/list', token: mode.token! });
  const parsed = tmdbGenresPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    throw new HttpsError('internal', 'Received unexpected genre response from movie catalog.');
  }

  const response: GenresResponse = { genres: parsed.data.genres, source: 'tmdb' };
  tmdbCache.set(cacheKey, response, TMDB_CACHE_TTL_MS.genres);
  return response;
});

const MOVIE_LIST_ENDPOINTS: Record<MovieListCategory, string> = {
  trending: '/trending/movie/week',
  popular: '/movie/popular',
  top_rated: '/movie/top_rated',
  now_playing: '/movie/now_playing',
  upcoming: '/movie/upcoming',
};

export const tmdbGetMovieList = onCall(
  CALLABLE_OPTIONS,
  async (request): Promise<PaginatedMovies> => {
    const uid = requireAuthUid(request);
    tmdbRateLimiter.consume(uid);

    const input = parseInput(getMovieListInputSchema, request.data);
    const mode = getRuntimeOrThrow();
    if (mode.useFixtures) {
      return getFixtureMovieList(input.category, input.page);
    }

    const effectiveRegion =
      input.category === 'trending' ? undefined : (input.region ?? TMDB_DEFAULT_REGION);
    const cacheKey = buildMovieListCacheKey(input.category, input.page, effectiveRegion);
    const cached = tmdbCache.get(cacheKey) as PaginatedMovies | undefined;
    if (cached) {
      return { ...cached, source: 'cache' };
    }

    const raw = await fetchTmdbJson({
      path: MOVIE_LIST_ENDPOINTS[input.category],
      token: mode.token!,
      query: {
        page: input.page,
        include_adult: false,
        region: effectiveRegion,
      },
    });
    const parsed = tmdbPaginatedMoviesPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      throw new HttpsError(
        'internal',
        `Received unexpected ${input.category} response from movie catalog.`,
      );
    }

    const response = normalizePaginatedMovies(parsed.data, 'tmdb');
    tmdbCache.set(cacheKey, response, TMDB_CACHE_TTL_MS[input.category]);
    return response;
  },
);

export const tmdbGetTrendingMovies = onCall(
  CALLABLE_OPTIONS,
  async (request): Promise<PaginatedMovies> => {
    const uid = requireAuthUid(request);
    tmdbRateLimiter.consume(uid);

    const input = parseInput(getTrendingMoviesInputSchema, request.data);
    const mode = getRuntimeOrThrow();
    if (mode.useFixtures) {
      return getFixtureTrendingMovies(input.timeWindow, input.page);
    }

    const cacheKey = buildTrendingCacheKey(input.timeWindow, input.page);
    const cached = tmdbCache.get(cacheKey) as PaginatedMovies | undefined;
    if (cached) {
      return { ...cached, source: 'cache' };
    }

    const raw = await fetchTmdbJson({
      path: `/trending/movie/${input.timeWindow}`,
      token: mode.token!,
      query: { page: input.page, include_adult: false },
    });
    const parsed = tmdbPaginatedMoviesPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      throw new HttpsError('internal', 'Received unexpected trending response from movie catalog.');
    }

    const response = normalizePaginatedMovies(parsed.data, 'tmdb');
    tmdbCache.set(cacheKey, response, TMDB_CACHE_TTL_MS.trending);
    return response;
  },
);

export function buildDiscoverWithGenresParam(genreIds?: readonly number[]): string | undefined {
  if (!genreIds || genreIds.length === 0) {
    return undefined;
  }
  // Use pipe-separated OR semantics so 2-5 selected genres match ANY selected genre.
  return [...new Set(genreIds)].sort((a, b) => a - b).join('|');
}

export const tmdbDiscoverMovies = onCall(
  CALLABLE_OPTIONS,
  async (request): Promise<PaginatedMovies> => {
    const uid = requireAuthUid(request);
    tmdbRateLimiter.consume(uid);

    const input = parseInput(discoverMoviesInputSchema, request.data);
    const mode = getRuntimeOrThrow();
    if (mode.useFixtures) {
      return getFixtureDiscoverMovies(input);
    }

    const withGenres = buildDiscoverWithGenresParam(input.genreIds);
    const effectiveRegion = input.region ?? TMDB_DEFAULT_REGION;
    const cacheKey = buildDiscoverCacheKey({ ...input, region: effectiveRegion });
    const cached = tmdbCache.get(cacheKey) as PaginatedMovies | undefined;
    if (cached) {
      return { ...cached, source: 'cache' };
    }

    const raw = await fetchTmdbJson({
      path: '/discover/movie',
      token: mode.token!,
      query: {
        page: input.page,
        include_adult: false,
        include_video: false,
        sort_by: input.sortBy,
        with_genres: withGenres,
        primary_release_year: input.year,
        'vote_average.gte': input.minRating,
        'vote_count.gte': input.sortBy === 'vote_average.desc' ? 200 : 20,
        region: effectiveRegion,
      },
    });
    const parsed = tmdbPaginatedMoviesPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      throw new HttpsError('internal', 'Received unexpected discover response from movie catalog.');
    }

    const response = normalizePaginatedMovies(parsed.data, 'tmdb');
    tmdbCache.set(cacheKey, response, TMDB_CACHE_TTL_MS.discover);
    return response;
  },
);

export const tmdbSearchMovies = onCall(
  CALLABLE_OPTIONS,
  async (request): Promise<PaginatedMovies> => {
    const uid = requireAuthUid(request);
    tmdbRateLimiter.consume(uid);

    const input = parseInput(searchMoviesInputSchema, request.data);
    const mode = getRuntimeOrThrow();
    if (mode.useFixtures) {
      return getFixtureSearchMovies(input);
    }

    const effectiveRegion = input.region ?? TMDB_DEFAULT_REGION;
    const cacheKey = buildSearchCacheKey({ ...input, region: effectiveRegion });
    const cached = tmdbCache.get(cacheKey) as PaginatedMovies | undefined;
    if (cached) {
      return { ...cached, source: 'cache' };
    }

    const raw = await fetchTmdbJson({
      path: '/search/movie',
      token: mode.token!,
      query: {
        query: input.query,
        page: input.page,
        include_adult: false,
        primary_release_year: input.year,
        region: effectiveRegion,
      },
    });
    const parsed = tmdbPaginatedMoviesPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      throw new HttpsError('internal', 'Received unexpected search response from movie catalog.');
    }

    const response = normalizePaginatedMovies(parsed.data, 'tmdb');
    tmdbCache.set(cacheKey, response, TMDB_CACHE_TTL_MS.search);
    return response;
  },
);

export const tmdbGetMovieDetails = onCall(
  CALLABLE_OPTIONS,
  async (request): Promise<MovieDetailsResponse> => {
    const uid = requireAuthUid(request);
    tmdbRateLimiter.consume(uid);

    const input = parseInput(getMovieDetailsInputSchema, request.data);
    const mode = getRuntimeOrThrow();
    if (mode.useFixtures) {
      return { movie: getFixtureMovieDetails(input.movieId, input.region), source: 'fixture' };
    }

    const cacheKey = buildMovieDetailsCacheKey(input.movieId, input.region);
    const cached = tmdbCache.get(cacheKey) as MovieDetailsResponse | undefined;
    if (cached) {
      return { ...cached, source: 'cache' };
    }

    const raw = await fetchTmdbJson({
      path: `/movie/${input.movieId}`,
      token: mode.token!,
      query: {
        append_to_response: 'credits,videos,watch/providers,recommendations',
      },
    });
    const parsed = tmdbMovieDetailsPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      throw new HttpsError('internal', 'Received unexpected details response from movie catalog.');
    }

    const response: MovieDetailsResponse = {
      movie: normalizeMovieDetails(parsed.data, input.region),
      source: 'tmdb',
    };
    tmdbCache.set(cacheKey, response, TMDB_CACHE_TTL_MS.details);
    return response;
  },
);
