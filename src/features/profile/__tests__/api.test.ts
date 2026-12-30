import { describe, expect, it, jest } from '@jest/globals';
import { httpsCallable } from 'firebase/functions';

import { markWatched, savePreferences, toggleWatchlist } from '@/features/profile/api';
import { getFirebaseFunctions } from '@/lib/firebase';

jest.mock('@/lib/firebase', () => ({
  getFirebaseFunctions: jest.fn(),
}));

jest.mock('firebase/functions', () => ({
  httpsCallable: jest.fn(),
}));

const mockedGetFunctions = jest.mocked(getFirebaseFunctions);
const mockedHttpsCallable = jest.mocked(httpsCallable);

const SAMPLE_MOVIE = {
  title: 'Orbital Horizon',
  posterPath: '/orbital.jpg',
  posterUrl: 'https://image.tmdb.org/t/p/w500/orbital.jpg',
  releaseYear: 2025,
  voteAverage: 8.6,
  genreIds: [878, 53],
};

describe('profile api callable wrappers', () => {
  it('calls savePreferences with validated payload and parses response', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({
      data: { favoriteGenreIds: [28, 878], preferredRegion: 'US', unchanged: false },
    }));
    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    const result = await savePreferences({ favoriteGenreIds: [878, 28], preferredRegion: 'US' });
    expect(mockedHttpsCallable).toHaveBeenCalledWith(expect.anything(), 'savePreferences');
    expect(invoke).toHaveBeenCalledWith({ favoriteGenreIds: [878, 28], preferredRegion: 'US' });
    expect(result).toEqual({
      favoriteGenreIds: [28, 878],
      preferredRegion: 'US',
      unchanged: false,
    });
  });

  it('calls toggleWatchlist and validates response', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({
      data: { movieId: 900001, inWatchlist: true },
    }));
    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    const result = await toggleWatchlist({ movieId: 900001, movie: SAMPLE_MOVIE });
    expect(mockedHttpsCallable).toHaveBeenCalledWith(expect.anything(), 'toggleWatchlist');
    expect(invoke).toHaveBeenCalledWith({ movieId: 900001, movie: SAMPLE_MOVIE });
    expect(result).toEqual({ movieId: 900001, inWatchlist: true });
  });

  it('calls markWatched for set and remove actions', async () => {
    const invoke = jest.fn(async (data: unknown) => {
      const payload = data as { action: 'set' | 'remove'; movieId: number; rating?: number | null };
      return {
        data: {
          movieId: payload.movieId,
          watched: payload.action === 'set',
          rating: payload.action === 'set' ? (payload.rating ?? null) : null,
        },
      };
    });
    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    const setResult = await markWatched({
      action: 'set',
      movieId: 900001,
      movie: SAMPLE_MOVIE,
      rating: 4,
    });
    expect(mockedHttpsCallable).toHaveBeenCalledWith(expect.anything(), 'markWatched');
    expect(setResult).toEqual({ movieId: 900001, watched: true, rating: 4 });

    const removeResult = await markWatched({ action: 'remove', movieId: 900001 });
    expect(removeResult).toEqual({ movieId: 900001, watched: false, rating: null });
  });

  it('rejects invalid input before calling Firebase', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({ data: {} }));
    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    await expect(
      savePreferences({ favoriteGenreIds: [], preferredRegion: 'invalid' }),
    ).rejects.toThrow('Invalid preferences request');
    expect(invoke).not.toHaveBeenCalled();
  });
});
