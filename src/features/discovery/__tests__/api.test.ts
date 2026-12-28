import { describe, expect, it, jest } from '@jest/globals';
import { httpsCallable } from 'firebase/functions';

import { fetchMovieList, fetchTrendingMovies } from '@/features/discovery/api';
import { getFirebaseFunctions } from '@/lib/firebase';

jest.mock('@/lib/firebase', () => ({
  getFirebaseFunctions: jest.fn(),
}));

jest.mock('firebase/functions', () => ({
  httpsCallable: jest.fn(),
}));

const mockedGetFunctions = jest.mocked(getFirebaseFunctions);
const mockedHttpsCallable = jest.mocked(httpsCallable);

describe('discovery api', () => {
  it('calls tmdbGetTrendingMovies and validates response payload', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({
      data: {
        page: 1,
        totalPages: 2,
        totalResults: 12,
        source: 'fixture',
        results: [
          {
            id: 900001,
            title: 'Orbital Horizon',
            overview: 'A sci-fi thriller.',
            posterPath: null,
            posterUrl: null,
            backdropUrl: null,
            releaseDate: '2025-11-14',
            releaseYear: 2025,
            voteAverage: 8.6,
            voteCount: 4210,
            genreIds: [878],
            originalLanguage: 'en',
          },
        ],
      },
    }));

    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    const result = await fetchTrendingMovies(1, 'week');
    expect(mockedHttpsCallable).toHaveBeenCalledWith(expect.anything(), 'tmdbGetTrendingMovies');
    expect(invoke).toHaveBeenCalledWith({ page: 1, timeWindow: 'week' });
    expect(result.source).toBe('fixture');
    expect(result.results[0]?.title).toBe('Orbital Horizon');
  });

  it('calls tmdbGetMovieList for category rails', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({
      data: {
        page: 1,
        totalPages: 2,
        totalResults: 12,
        source: 'fixture',
        results: [
          {
            id: 900001,
            title: 'Orbital Horizon',
            overview: 'A sci-fi thriller.',
            posterPath: null,
            posterUrl: null,
            backdropUrl: null,
            releaseDate: '2025-11-14',
            releaseYear: 2025,
            voteAverage: 8.6,
            voteCount: 4210,
            genreIds: [878],
            originalLanguage: 'en',
          },
        ],
      },
    }));

    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    const result = await fetchMovieList('top_rated', 1);
    expect(mockedHttpsCallable).toHaveBeenCalledWith(expect.anything(), 'tmdbGetMovieList');
    expect(invoke).toHaveBeenCalledWith({ category: 'top_rated', page: 1 });
    expect(result.results[0]?.title).toBe('Orbital Horizon');
  });

  it('rejects malformed payloads failing Zod validation', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({ data: { invalid: true } }));
    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    await expect(fetchTrendingMovies(1)).rejects.toThrow('invalid trending movies');
  });
});
