import type { FeedMode, MovieFilters, MovieSummary, PaginatedMovies } from './types';

export const MAX_DISCOVERY_PAGE = 500;
export const MIN_SEARCH_QUERY_LENGTH = 2;

export function countActiveFilters(filters: MovieFilters): number {
  let count = filters.genreIds.length;
  if (filters.year !== null) count += 1;
  if (filters.minRating !== null) count += 1;
  if (filters.sortBy !== 'popularity.desc') count += 1;
  return count;
}

export function deriveFeedMode(debouncedQuery: string, filters: MovieFilters): FeedMode {
  if (debouncedQuery.trim().length >= MIN_SEARCH_QUERY_LENGTH) {
    return 'search';
  }
  if (countActiveFilters(filters) > 0) {
    return 'discover';
  }
  return 'trending';
}

export function mergeUniqueMovies(pages: readonly PaginatedMovies[] | undefined): MovieSummary[] {
  if (!pages || pages.length === 0) {
    return [];
  }

  const seen = new Set<number>();
  const merged: MovieSummary[] = [];

  for (const page of pages) {
    for (const movie of page.results) {
      if (!seen.has(movie.id)) {
        seen.add(movie.id);
        merged.push(movie);
      }
    }
  }

  return merged;
}

export function getNextMoviePageParam(lastPage: PaginatedMovies): number | undefined {
  if (lastPage.totalPages <= 0) {
    return undefined;
  }
  const cappedMax = Math.min(lastPage.totalPages, MAX_DISCOVERY_PAGE);
  if (lastPage.page >= cappedMax) {
    return undefined;
  }
  return lastPage.page + 1;
}
