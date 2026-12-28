import { HttpsError } from 'firebase-functions/v2/https';

import { fetchTmdbJson } from '../tmdb/client.js';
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

function filterAndSortFixtureDeck(filters: RoomDeckFilters): MovieSummary[] {
  let movies = getAllFixtureMovieSummaries();

  if (filters.genreIds.length > 0) {
    movies = movies.filter((movie) =>
      filters.genreIds.every((genreId) => movie.genreIds.includes(genreId)),
    );
  }
  if (filters.year !== null) {
    movies = movies.filter((movie) => movie.releaseYear === filters.year);
  }
  if (filters.minRating !== null) {
    movies = movies.filter((movie) => movie.voteAverage >= filters.minRating!);
  }

  switch (filters.category) {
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

  // Fallback to the full 12-movie fixture catalog if overly narrow filters yield zero rows.
  return movies.length > 0 ? movies : getAllFixtureMovieSummaries();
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
}): Promise<SeededDeckPage> {
  const { filters, page, useFixtures, token } = options;

  if (useFixtures) {
    return {
      movies: page === 1 ? filterAndSortFixtureDeck(filters) : [],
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

  const useDiscover =
    filters.category === 'discover' ||
    filters.genreIds.length > 0 ||
    filters.minRating !== null ||
    filters.year !== null;

  const path =
    useDiscover || filters.category === 'discover'
      ? '/discover/movie'
      : CATEGORY_PATHS[filters.category];
  const sortedGenres =
    filters.genreIds.length > 0
      ? [...filters.genreIds].sort((a, b) => a - b).join(',')
      : undefined;

  const raw = await fetchTmdbJson({
    path,
    token,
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
  });

  const parsed = tmdbPaginatedMoviesPayloadSchema.safeParse(raw);
  if (!parsed.success) {
    throw new HttpsError('internal', 'Received unexpected movie catalog response while seeding room deck.');
  }

  const clampedTotalPages = Math.min(parsed.data.total_pages, TMDB_MAX_PAGE);
  const movies = parsed.data.results.map(normalizeMovieSummary).slice(0, INITIAL_ROOM_DECK_SIZE);

  return {
    movies,
    page: parsed.data.page,
    totalPages: clampedTotalPages,
    hasMore: parsed.data.page < clampedTotalPages,
    source: 'tmdb',
  };
}
