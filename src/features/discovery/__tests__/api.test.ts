import { describe, expect, it, jest } from '@jest/globals';
import { httpsCallable } from 'firebase/functions';

import { fetchMovieDetails, fetchMovieList, fetchTrendingMovies } from '@/features/discovery/api';
import { discoveryKeys } from '@/features/discovery/hooks';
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

  it('passes normalized region to tmdbGetMovieDetails and parses watchProviders and recommendations', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({
      data: {
        source: 'tmdb',
        movie: {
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
          tagline: null,
          runtimeMinutes: 134,
          status: 'Released',
          genres: [{ id: 878, name: 'Sci-Fi' }],
          director: 'Nadia Chen',
          cast: [],
          trailerYoutubeKey: null,
          imdbId: null,
          watchProviders: {
            region: 'US',
            link: 'https://www.themoviedb.org/movie/900001/watch?locale=US',
            flatrate: [{ providerId: 8, providerName: 'Netflix', logoUrl: null }],
            rent: [],
            buy: [],
          },
          recommendations: [
            {
              id: 900002,
              title: 'Midnight Ramen Club',
              overview: 'Comedy drama.',
              posterPath: null,
              posterUrl: null,
              backdropUrl: null,
              releaseDate: '2024-06-21',
              releaseYear: 2024,
              voteAverage: 8.1,
              voteCount: 1980,
              genreIds: [35, 18],
              originalLanguage: 'ja',
            },
          ],
        },
      },
    }));

    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    const usDetails = await fetchMovieDetails(900001, 'us');
    expect(mockedHttpsCallable).toHaveBeenCalledWith(expect.anything(), 'tmdbGetMovieDetails');
    expect(invoke).toHaveBeenCalledWith({ movieId: 900001, region: 'US' });
    expect(usDetails.movie.watchProviders.region).toBe('US');
    expect(usDetails.movie.watchProviders.flatrate[0]?.providerName).toBe('Netflix');
    expect(usDetails.movie.recommendations[0]?.id).toBe(900002);

    await fetchMovieDetails(900001);
    expect(invoke).toHaveBeenCalledWith({ movieId: 900001, region: 'IN' });
  });

  it('separates movie details query keys by normalized region', () => {
    expect(discoveryKeys.details(900001)).toEqual(['tmdb', 'details', 900001, 'IN']);
    expect(discoveryKeys.details(900001, 'us')).toEqual(['tmdb', 'details', 900001, 'US']);
    expect(discoveryKeys.details(900001, 'IN')).not.toEqual(discoveryKeys.details(900001, 'US'));
    expect(discoveryKeys.details(900001, 'invalid')).toEqual(['tmdb', 'details', 900001, 'IN']);
  });
});
