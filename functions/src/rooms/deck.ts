import { HttpsError } from 'firebase-functions/v2/https';

import { fetchTmdbJson, type FetchLike } from '../tmdb/client.js';
import { TMDB_MAX_PAGE } from '../tmdb/config.js';
import { getAllFixtureMovieSummaries } from '../tmdb/fixtures.js';
import { normalizeMovieSummary } from '../tmdb/normalizer.js';
import { tmdbPaginatedMoviesPayloadSchema } from '../tmdb/schemas.js';
import type { MovieSummary } from '../tmdb/types.js';
import type { RoomDeckFilters } from './types.js';

export const INITIAL_ROOM_DECK_SIZE = 20;

export interface SeededDeckPage {
  movies: MovieSummary[];
  page: number;
  totalPages: number;
  hasMore: boolean;
  source: 'tmdb' | 'fixture';
}

const CATEGORY_PATHS: Record<Exclude<RoomDeckFilters['category'], 'discover'>, string> = {
  trending: '/trending/movie/week',
  popular: '/movie/popular',
  top_rated: '/movie/top_rated',
  now_playing: '/movie/now_playing',
  upcoming: '/movie/upcoming',
};

export function filterExcludedMovies<T extends { id: number }>(
  movies: readonly T[],
  excludedMovieIds?: ReadonlySet<number>,
): T[] {
  if (!excludedMovieIds || excludedMovieIds.size === 0) {
    return movies.slice();
  }
  return movies.filter((movie) => !excludedMovieIds.has(movie.id));
}

function sortFixtureMovies(movies: MovieSummary[], category: RoomDeckFilters['category']): void {
  switch (category) {
    case 'top_rated':
      movies.sort((a, b) => b.voteAverage - a.voteAverage);
      break;
    case 'now_playing':
    case 'upcoming':
      movies.sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
      break;
    case 'popular':
      movies.sort((a, b) => b.voteCount * b.voteAverage - a.voteCount * a.voteAverage);
      break;
    case 'trending':
    case 'discover':
    default:
      movies.sort((a, b) => b.voteCount - a.voteCount);
      break;
  }
}

function filterAndSortFixtureDeck(
  filters: RoomDeckFilters,
  excludedMovieIds?: ReadonlySet<number>,
): MovieSummary[] {
  const allFixtures = getAllFixtureMovieSummaries();
  let movies = allFixtures;

  if (filters.genreIds.length > 0) {
    movies = movies.filter((movie) =>
      filters.genreIds.some((genreId) => movie.genreIds.includes(genreId)),
    );
  }
  if (filters.year !== null) {
    movies = movies.filter((movie) => movie.releaseYear === filters.year);
  }
  if (filters.minRating !== null) {
    movies = movies.filter((movie) => movie.voteAverage >= filters.minRating!);
  }

  sortFixtureMovies(movies, filters.category);

  // Fallback to the full 12-movie fixture catalog if overly narrow filters yield zero rows.
  let candidates = movies.length > 0 ? movies : [...allFixtures];
  if (movies.length === 0) {
    sortFixtureMovies(candidates, filters.category);
  }

  const filtered = filterExcludedMovies(candidates, excludedMovieIds);
  if (filtered.length > 0) {
    return filtered;
  }

  // If every matching movie was watched, fall back to unwatched movies from the full catalog.
  if (movies.length > 0 && movies.length < allFixtures.length) {
    candidates = [...allFixtures];
    sortFixtureMovies(candidates, filters.category);
    return filterExcludedMovies(candidates, excludedMovieIds);
  }

  return [];
}

export function buildRoomDeckRequest(
  filters: RoomDeckFilters,
  page: number,
): {
  path: string;
  query: Record<string, string | number | boolean | undefined>;
} {
  const useDiscover =
    filters.category === 'discover' ||
    filters.genreIds.length > 0 ||
    filters.minRating !== null ||
    filters.year !== null;

  const path =
    useDiscover || filters.category === 'discover'
      ? '/discover/movie'
      : CATEGORY_PATHS[filters.category];
  // Use pipe-separated OR semantics so selecting multiple genres matches ANY selected genre.
  const sortedGenres =
    filters.genreIds.length > 0
      ? [...filters.genreIds].sort((a, b) => a - b).join('|')
      : undefined;

  return {
    path,
    query: useDiscover
      ? {
          page,
          include_adult: false,
          include_video: false,
          sort_by: filters.category === 'top_rated' ? 'vote_average.desc' : 'popularity.desc',
          with_genres: sortedGenres,
          primary_release_year: filters.year ?? undefined,
          'vote_average.gte': filters.minRating ?? undefined,
          'vote_count.gte': filters.category === 'top_rated' ? 200 : 20,
        }
      : {
          page,
          include_adult: false,
        },
  };
}

/**
 * Fetches a page of normalized movies for seeding a room deck.
 * - Live TMDB mode: returns up to 20 movies per page.
 * - Offline emulator fixture mode: returns all matching fixtures (all 12 by default)
 *   in a single page with `hasMore: false`.
 */
export async function fetchRoomDeckPage(options: {
  filters: RoomDeckFilters;
  page: number;
  useFixtures: boolean;
  token: string | null;
  excludedMovieIds?: ReadonlySet<number>;
  fetchImpl?: FetchLike;
}): Promise<SeededDeckPage> {
  const { filters, page, useFixtures, token, excludedMovieIds, fetchImpl } = options;

  if (useFixtures) {
    return {
      movies: page === 1 ? filterAndSortFixtureDeck(filters, excludedMovieIds) : [],
      page: 1,
      totalPages: 1,
      hasMore: false,
      source: 'fixture',
    };
  }

  if (!token) {
    throw new HttpsError(
      'failed-precondition',
      'TMDB_API_TOKEN is not configured for the backend.',
    );
  }

  const { path, query } = buildRoomDeckRequest(filters, page);
  const raw = await fetchTmdbJson({
    path,
    token,
    query,
    fetchImpl,
  });

  const parsed = tmdbPaginatedMoviesPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    throw new HttpsError('internal', 'Received unexpected movie catalog response while seeding room deck.');
  }

  const clampedTotalPages = Math.min(parsed.data.total_pages, TMDB_MAX_PAGE);
  const unwatchedResults =
    excludedMovieIds && excludedMovieIds.size > 0
      ? parsed.data.results.filter((item) => !excludedMovieIds.has(item.id))
      : parsed.data.results;
  const movies = unwatchedResults.map(normalizeMovieSummary).slice(0, INITIAL_ROOM_DECK_SIZE);

  return {
    movies,
    page: parsed.data.page,
    totalPages: clampedTotalPages,
    hasMore: parsed.data.page < clampedTotalPages,
    source: 'tmdb',
  };
}
