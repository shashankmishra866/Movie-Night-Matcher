import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { callBackendApi } from '@/lib/api';
import { markWatched, savePreferences, toggleWatchlist } from '@/features/profile/api';

jest.mock('@/lib/api', () => ({
  callBackendApi: jest.fn(),
}));

const mockedCallBackendApi = jest.mocked(callBackendApi);

const SAMPLE_MOVIE = {
  title: 'Orbital Horizon',
  posterPath: '/orbital.jpg',
  posterUrl: 'https://image.tmdb.org/t/p/w500/orbital.jpg',
  releaseYear: 2025,
  voteAverage: 8.6,
  genreIds: [878, 53],
};

describe('profile api wrappers', () => {
  beforeEach(() => {
    mockedCallBackendApi.mockReset();
  });

  it('calls savePreferences with validated payload and parses response', async () => {
    mockedCallBackendApi.mockResolvedValueOnce({
      favoriteGenreIds: [28, 878],
      preferredRegion: 'US',
      unchanged: false,
    });

    const result = await savePreferences({ favoriteGenreIds: [878, 28], preferredRegion: 'US' });
    expect(mockedCallBackendApi).toHaveBeenCalledWith('savePreferences', {
      favoriteGenreIds: [878, 28],
      preferredRegion: 'US',
    });
    expect(result).toEqual({
      favoriteGenreIds: [28, 878],
      preferredRegion: 'US',
      unchanged: false,
    });
  });

  it('calls toggleWatchlist and validates response', async () => {
    mockedCallBackendApi.mockResolvedValueOnce({ movieId: 900001, inWatchlist: true });

    const result = await toggleWatchlist({ movieId: 900001, movie: SAMPLE_MOVIE });
    expect(mockedCallBackendApi).toHaveBeenCalledWith('toggleWatchlist', {
      movieId: 900001,
      movie: SAMPLE_MOVIE,
    });
    expect(result).toEqual({ movieId: 900001, inWatchlist: true });
  });

  it('calls markWatched for set and remove actions', async () => {
    mockedCallBackendApi.mockImplementation((async (_endpoint: string, data: unknown) => {
      const payload = data as { action: 'set' | 'remove'; movieId: number; rating?: number | null };
      return {
        movieId: payload.movieId,
        watched: payload.action === 'set',
        rating: payload.action === 'set' ? (payload.rating ?? null) : null,
      };
    }) as typeof callBackendApi);

    const setResult = await markWatched({
      action: 'set',
      movieId: 900001,
      movie: SAMPLE_MOVIE,
      rating: 4,
    });
    expect(mockedCallBackendApi).toHaveBeenCalledWith('markWatched', {
      action: 'set',
      movieId: 900001,
      movie: SAMPLE_MOVIE,
      rating: 4,
    });
    expect(setResult).toEqual({ movieId: 900001, watched: true, rating: 4 });

    const removeResult = await markWatched({ action: 'remove', movieId: 900001 });
    expect(removeResult).toEqual({ movieId: 900001, watched: false, rating: null });
  });

  it('rejects invalid input before calling the backend', async () => {
    await expect(
      savePreferences({ favoriteGenreIds: [], preferredRegion: 'invalid' }),
    ).rejects.toThrow('Invalid preferences request');
    expect(mockedCallBackendApi).not.toHaveBeenCalled();
  });
});
