import { describe, expect, it } from '@jest/globals';

import {
  countActiveFilters,
  deriveFeedMode,
  getNextMoviePageParam,
  mergeUniqueMovies,
} from '@/features/discovery/pagination';
import { DEFAULT_MOVIE_FILTERS } from '@/features/discovery/store';
import type { MovieSummary, PaginatedMovies } from '@/features/discovery/types';

function makeMovie(id: number): MovieSummary {
  return {
    id,
    title: `Movie ${id}`,
    overview: 'Overview',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2024-01-01',
    releaseYear: 2024,
    voteAverage: 7.5,
    voteCount: 100,
    genreIds: [18],
    originalLanguage: 'en',
  };
}

describe('discovery pagination helpers', () => {
  it('derives feedMode from search query and filters', () => {
    expect(deriveFeedMode('', DEFAULT_MOVIE_FILTERS)).toBe('trending');
    expect(deriveFeedMode('a', DEFAULT_MOVIE_FILTERS)).toBe('trending');
    expect(deriveFeedMode('dune', DEFAULT_MOVIE_FILTERS)).toBe('search');
    expect(deriveFeedMode('', { ...DEFAULT_MOVIE_FILTERS, genreIds: [28] })).toBe('discover');
    expect(
      countActiveFilters({
        genreIds: [28, 878],
        year: 2024,
        minRating: 7,
        sortBy: 'vote_average.desc',
      }),
    ).toBe(5);
  });

  it('merges pages while deduplicating repeated movie IDs', () => {
    const pages: PaginatedMovies[] = [
      {
        page: 1,
        totalPages: 2,
        totalResults: 3,
        results: [makeMovie(1), makeMovie(2)],
        source: 'tmdb',
      },
      {
        page: 2,
        totalPages: 2,
        totalResults: 3,
        results: [makeMovie(2), makeMovie(3)],
        source: 'tmdb',
      },
    ];
    expect(mergeUniqueMovies(pages).map((m) => m.id)).toEqual([1, 2, 3]);
  });

  it('stops pagination at totalPages and caps at 500', () => {
    expect(
      getNextMoviePageParam({
        page: 1,
        totalPages: 3,
        totalResults: 60,
        results: [],
        source: 'tmdb',
      }),
    ).toBe(2);
    expect(
      getNextMoviePageParam({
        page: 3,
        totalPages: 3,
        totalResults: 60,
        results: [],
        source: 'tmdb',
      }),
    ).toBeUndefined();
    expect(
      getNextMoviePageParam({
        page: 500,
        totalPages: 900,
        totalResults: 18000,
        results: [],
        source: 'tmdb',
      }),
    ).toBeUndefined();
    expect(
      getNextMoviePageParam({
        page: 1,
        totalPages: 0,
        totalResults: 0,
        results: [],
        source: 'tmdb',
      }),
    ).toBeUndefined();
  });
});
