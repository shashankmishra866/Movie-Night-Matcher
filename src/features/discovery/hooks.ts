import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import {
  fetchDiscoverMovies,
  fetchGenres,
  fetchMovieDetails,
  fetchMovieList,
  fetchSearchMovies,
  fetchTrendingMovies,
} from './api';
import { isRetryableDiscoveryError } from './errors';
import { deriveFeedMode, getNextMoviePageParam } from './pagination';
import {
  DEFAULT_DISCOVERY_REGION,
  normalizeDiscoveryRegion,
  type MovieFilters,
  type MovieListCategory,
} from './types';

export const discoveryKeys = {
  all: ['tmdb'] as const,
  genres: () => ['tmdb', 'genres'] as const,
  list: (category: MovieListCategory, page: number = 1) =>
    ['tmdb', 'list', category, page] as const,
  listGrid: (category: MovieListCategory | null) => ['tmdb', 'list-grid', category] as const,
  details: (movieId: number | null, region: string = DEFAULT_DISCOVERY_REGION) =>
    ['tmdb', 'details', movieId, normalizeDiscoveryRegion(region)] as const,
  personalized: (genreIds: readonly number[]) =>
    ['tmdb', 'personalized', [...genreIds].sort((a, b) => a - b)] as const,
};

function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < 2 && isRetryableDiscoveryError(error);
}

export function useGenresQuery() {
  return useQuery({
    queryKey: ['tmdb', 'genres'],
    queryFn: fetchGenres,
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: shouldRetry,
  });
}

export function useMovieListQuery(category: MovieListCategory) {
  return useQuery({
    queryKey: ['tmdb', 'list', category, 1],
    queryFn: () => fetchMovieList(category, 1),
    staleTime: category === 'now_playing' ? 20 * 60 * 1000 : 30 * 60 * 1000,
    retry: shouldRetry,
  });
}

export function useInfiniteMovieListQuery(category: MovieListCategory | null) {
  return useInfiniteQuery({
    queryKey: ['tmdb', 'list-grid', category],
    initialPageParam: 1,
    enabled: category !== null,
    queryFn: ({ pageParam }) => fetchMovieList(category!, pageParam),
    getNextPageParam: getNextMoviePageParam,
    staleTime: 20 * 60 * 1000,
    retry: shouldRetry,
  });
}

export function useMovieFeedQuery(
  debouncedQuery: string,
  filters: MovieFilters,
  enabled: boolean = true,
) {
  const trimmedQuery = debouncedQuery.trim();
  const mode = deriveFeedMode(trimmedQuery, filters);
  const sortedGenres = [...filters.genreIds].sort((a, b) => a - b);

  const query = useInfiniteQuery({
    queryKey: [
      'tmdb',
      'feed',
      mode,
      mode === 'search' ? trimmedQuery.toLowerCase() : null,
      mode === 'discover' ? sortedGenres : null,
      mode === 'discover' || mode === 'search' ? filters.year : null,
      mode === 'discover' ? filters.minRating : null,
      mode === 'discover' ? filters.sortBy : null,
    ],
    initialPageParam: 1,
    enabled,
    queryFn: ({ pageParam }) => {
      if (mode === 'search') {
        return fetchSearchMovies(trimmedQuery, pageParam, filters.year);
      }
      if (mode === 'discover') {
        return fetchDiscoverMovies(filters, pageParam);
      }
      return fetchTrendingMovies(pageParam, 'week');
    },
    getNextPageParam: getNextMoviePageParam,
    staleTime: mode === 'trending' ? 30 * 60 * 1000 : 10 * 60 * 1000,
    retry: shouldRetry,
  });

  return {
    ...query,
    mode,
  };
}

export function useMovieDetailsQuery(
  movieId: number | null,
  region: string = DEFAULT_DISCOVERY_REGION,
) {
  const normalizedRegion = normalizeDiscoveryRegion(region);
  return useQuery({
    queryKey: discoveryKeys.details(movieId, normalizedRegion),
    queryFn: () => fetchMovieDetails(movieId!, normalizedRegion),
    enabled: movieId !== null && Number.isInteger(movieId) && movieId > 0,
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    retry: shouldRetry,
  });
}

export function usePersonalizedMoviesQuery(favoriteGenreIds: readonly number[]) {
  const sortedGenres = [...new Set(favoriteGenreIds)].sort((a, b) => a - b).slice(0, 5);
  return useQuery({
    queryKey: discoveryKeys.personalized(sortedGenres),
    queryFn: () =>
      fetchDiscoverMovies(
        {
          genreIds: sortedGenres,
          year: null,
          minRating: 6.5,
          sortBy: 'popularity.desc',
        },
        1,
      ),
    enabled: sortedGenres.length > 0,
    staleTime: 15 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
    retry: shouldRetry,
  });
}
