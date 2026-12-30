import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { QueryClient } from '@tanstack/react-query';

import {
  applyMarkWatchedToCache,
  applyPreferencesToCache,
  applyToggleWatchlistToCache,
  clearProfileCache,
  profileKeys,
} from '@/features/profile/hooks';
import type { WatchedItem, WatchlistItem } from '@/features/profile/types';

jest.mock('@/lib/firebase', () => ({
  getFirebaseDb: jest.fn(),
  getFirebaseFunctions: jest.fn(),
}));

jest.mock('@/features/auth', () => ({
  useAuthStore: jest.fn(),
}));

const SAMPLE_MOVIE = {
  title: 'Orbital Horizon',
  posterPath: '/orbital.jpg',
  posterUrl: 'https://image.tmdb.org/t/p/w500/orbital.jpg',
  releaseYear: 2025,
  voteAverage: 8.6,
  genreIds: [878, 53],
};

const createdClients: QueryClient[] = [];

function createTestQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: { gcTime: 0 },
    },
  });
  createdClients.push(client);
  return client;
}

afterEach(() => {
  while (createdClients.length > 0) {
    createdClients.pop()?.clear();
  }
});

describe('profile query keys & targeted cache updates', () => {
  it('produces stable UID-scoped keys isolating accounts and signed-out state', () => {
    expect(profileKeys.preferences('user-a')).toEqual(['profile', 'user-a', 'preferences']);
    expect(profileKeys.preferences('user-b')).toEqual(['profile', 'user-b', 'preferences']);
    expect(profileKeys.preferences(null)).toEqual(['profile', 'anonymous', 'preferences']);
    expect(profileKeys.watchlist('user-a')).not.toEqual(profileKeys.watchlist('user-b'));
    expect(profileKeys.watched('user-a')).not.toEqual(profileKeys.watched('user-b'));
  });

  it('updates preferences cache directly without touching TMDB queries', () => {
    const qc = createTestQueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    qc.setQueryData(['tmdb', 'list', 'popular', 1], { page: 1 });

    applyPreferencesToCache(qc, 'user-a', {
      favoriteGenreIds: [28, 878],
      preferredRegion: 'US',
      unchanged: false,
    });

    expect(qc.getQueryData(profileKeys.preferences('user-a'))).toMatchObject({
      favoriteGenreIds: [28, 878],
      preferredRegion: 'US',
    });
    expect(qc.getQueryData(['tmdb', 'list', 'popular', 1])).toEqual({ page: 1 });
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it('updates watchlist and watched caches in-place and isolates other accounts', () => {
    const qc = createTestQueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    const existingWatchlist: WatchlistItem[] = [];
    const existingWatched: WatchedItem[] = [];

    qc.setQueryData(profileKeys.watchlist('user-a'), existingWatchlist);
    qc.setQueryData(profileKeys.watched('user-a'), existingWatched);
    qc.setQueryData(profileKeys.watchlist('user-b'), [
      { ...SAMPLE_MOVIE, movieId: 900002, addedAtMs: 1 },
    ]);
    qc.setQueryData(['tmdb', 'details', 900001, 'IN'], { id: 900001 });

    applyToggleWatchlistToCache(
      qc,
      'user-a',
      { movieId: 900001, movie: SAMPLE_MOVIE },
      { movieId: 900001, inWatchlist: true },
    );
    expect(qc.getQueryData<WatchlistItem[]>(profileKeys.watchlist('user-a'))?.[0]?.movieId).toBe(
      900001,
    );

    applyToggleWatchlistToCache(
      qc,
      'user-a',
      { movieId: 900001 },
      { movieId: 900001, inWatchlist: false },
    );
    expect(qc.getQueryData<WatchlistItem[]>(profileKeys.watchlist('user-a'))).toEqual([]);

    applyMarkWatchedToCache(
      qc,
      'user-a',
      { action: 'set', movieId: 900001, movie: SAMPLE_MOVIE, rating: 5 },
      { movieId: 900001, watched: true, rating: 5 },
    );
    expect(qc.getQueryData<WatchedItem[]>(profileKeys.watched('user-a'))?.[0]).toMatchObject({
      movieId: 900001,
      rating: 5,
    });

    applyMarkWatchedToCache(
      qc,
      'user-a',
      { action: 'remove', movieId: 900001 },
      { movieId: 900001, watched: false, rating: null },
    );
    expect(qc.getQueryData<WatchedItem[]>(profileKeys.watched('user-a'))).toEqual([]);

    // Unrelated account and discovery queries remain intact with zero broad invalidations.
    expect(qc.getQueryData<WatchlistItem[]>(profileKeys.watchlist('user-b'))?.[0]?.movieId).toBe(
      900002,
    );
    expect(qc.getQueryData(['tmdb', 'details', 900001, 'IN'])).toEqual({ id: 900001 });
    expect(invalidateSpy).not.toHaveBeenCalled();
  });

  it('invalidates only the target list when cache is empty and clears only profile queries on sign-out', () => {
    const qc = createTestQueryClient();
    const invalidateSpy = jest.spyOn(qc, 'invalidateQueries');
    qc.setQueryData(profileKeys.preferences('user-a'), {
      favoriteGenreIds: [28],
      preferredRegion: 'IN',
      updatedAtMs: 1,
    });
    qc.setQueryData(profileKeys.preferences('user-b'), {
      favoriteGenreIds: [18],
      preferredRegion: 'US',
      updatedAtMs: 1,
    });
    qc.setQueryData(['tmdb', 'genres'], { genres: [] });

    applyToggleWatchlistToCache(
      qc,
      'user-a',
      { movieId: 900001 },
      { movieId: 900001, inWatchlist: false },
    );
    expect(invalidateSpy).toHaveBeenCalledTimes(1);
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: profileKeys.watchlist('user-a') });

    clearProfileCache(qc, 'user-a');
    expect(qc.getQueryData(profileKeys.preferences('user-a'))).toBeUndefined();
    expect(qc.getQueryData(profileKeys.preferences('user-b'))).toBeDefined();
    expect(qc.getQueryData(['tmdb', 'genres'])).toEqual({ genres: [] });

    clearProfileCache(qc);
    expect(qc.getQueryData(profileKeys.preferences('user-b'))).toBeUndefined();
    expect(qc.getQueryData(['tmdb', 'genres'])).toEqual({ genres: [] });
  });
});
