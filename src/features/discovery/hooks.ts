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
import type { MovieFilters, MovieListCategory } from './types';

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

export function useMovieFeedQuery(debouncedQuery: string, filters: MovieFilters) {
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

export function useMovieDetailsQuery(movieId: number | null) {
  return useQuery({
    queryKey: ['tmdb', 'details', movieId],
    queryFn: () => fetchMovieDetails(movieId!),
    enabled: movieId !== null && Number.isInteger(movieId) && movieId > 0,
    staleTime: 30 * 60 * 1000,
    retry: shouldRetry,
  });
}
