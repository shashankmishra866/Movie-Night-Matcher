import { httpsCallable } from 'firebase/functions';

import { getFirebaseFunctions } from '@/lib/firebase';

import { genresResponseSchema, movieDetailsResponseSchema, paginatedMoviesSchema } from './schemas';
import {
  DEFAULT_DISCOVERY_REGION,
  normalizeDiscoveryRegion,
  type GenresResponse,
  type MovieDetailsResponse,
  type MovieFilters,
  type MovieListCategory,
  type PaginatedMovies,
} from './types';

function parseOrThrow<T>(
  schema: { safeParse: (value: unknown) => { success: true; data: T } | { success: false } },
  data: unknown,
  label: string,
): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new Error(`Received invalid ${label} data from the server.`);
  }
  return result.data;
}

export async function fetchGenres(): Promise<GenresResponse> {
  const callable = httpsCallable<Record<string, never>, unknown>(
    getFirebaseFunctions(),
    'tmdbGetGenres',
  );
  const response = await callable({});
  return parseOrThrow(genresResponseSchema, response.data, 'genres');
}

export async function fetchMovieList(
  category: MovieListCategory,
  page: number = 1,
): Promise<PaginatedMovies> {
  const callable = httpsCallable<{ category: MovieListCategory; page: number }, unknown>(
    getFirebaseFunctions(),
    'tmdbGetMovieList',
  );
  const response = await callable({ category, page });
  return parseOrThrow(paginatedMoviesSchema, response.data, `${category} movies`);
}

export async function fetchTrendingMovies(
  page: number = 1,
  timeWindow: 'day' | 'week' = 'week',
): Promise<PaginatedMovies> {
  const callable = httpsCallable<{ page: number; timeWindow: 'day' | 'week' }, unknown>(
    getFirebaseFunctions(),
    'tmdbGetTrendingMovies',
  );
  const response = await callable({ page, timeWindow });
  return parseOrThrow(paginatedMoviesSchema, response.data, 'trending movies');
}

export async function fetchDiscoverMovies(
  filters: MovieFilters,
  page: number = 1,
): Promise<PaginatedMovies> {
  const payload: {
    page: number;
    genreIds?: number[];
    year?: number;
    minRating?: number;
    sortBy: MovieFilters['sortBy'];
  } = {
    page,
    sortBy: filters.sortBy,
  };

  if (filters.genreIds.length > 0) {
    payload.genreIds = filters.genreIds.slice(0, 5);
  }
  if (filters.year !== null) {
    payload.year = filters.year;
  }
  if (filters.minRating !== null) {
    payload.minRating = filters.minRating;
  }

  const callable = httpsCallable<typeof payload, unknown>(
    getFirebaseFunctions(),
    'tmdbDiscoverMovies',
  );
  const response = await callable(payload);
  return parseOrThrow(paginatedMoviesSchema, response.data, 'discover movies');
}

export async function fetchSearchMovies(
  query: string,
  page: number = 1,
  year: number | null = null,
): Promise<PaginatedMovies> {
  const payload: { query: string; page: number; year?: number } = {
    query: query.trim(),
    page,
  };
  if (year !== null) {
    payload.year = year;
  }

  const callable = httpsCallable<typeof payload, unknown>(
    getFirebaseFunctions(),
    'tmdbSearchMovies',
  );
  const response = await callable(payload);
  return parseOrThrow(paginatedMoviesSchema, response.data, 'search movies');
}

export async function fetchMovieDetails(
  movieId: number,
  region: string = DEFAULT_DISCOVERY_REGION,
): Promise<MovieDetailsResponse> {
  const normalizedRegion = normalizeDiscoveryRegion(region);
  const callable = httpsCallable<{ movieId: number; region: string }, unknown>(
    getFirebaseFunctions(),
    'tmdbGetMovieDetails',
  );
  const response = await callable({ movieId, region: normalizedRegion });
  return parseOrThrow(movieDetailsResponseSchema, response.data, 'movie details');
}
