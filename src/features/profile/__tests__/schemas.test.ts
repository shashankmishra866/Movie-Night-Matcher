import { describe, expect, it, jest } from '@jest/globals';

import {
  markWatchedInputSchema,
  savePreferencesInputSchema,
  toggleWatchlistInputSchema,
} from '@/features/profile/schemas';
import { mapUserPreferences } from '@/features/profile/subscriptions';
import { DEFAULT_USER_PREFERENCES, PROFILE_DEFAULT_REGION } from '@/features/profile/types';

jest.mock('@/lib/firebase', () => ({
  getFirebaseDb: jest.fn(),
}));

const SAMPLE_METADATA = {
  title: 'Orbital Horizon',
  posterPath: '/orbital.jpg',
  posterUrl: 'https://image.tmdb.org/t/p/w500/orbital.jpg',
  releaseYear: 2025,
  voteAverage: 8.6,
  genreIds: [878, 53],
};

describe('profile schemas', () => {
  it('defaults preferredRegion to IN and validates ISO code and genre cap', () => {
    const parsed = savePreferencesInputSchema.parse({});
    expect(parsed.preferredRegion).toBe(PROFILE_DEFAULT_REGION);
    expect(parsed.preferredRegion).toBe('IN');
    expect(parsed.favoriteGenreIds).toEqual([]);

    expect(
      savePreferencesInputSchema.safeParse({ preferredRegion: 'US', favoriteGenreIds: [28, 18] })
        .success,
    ).toBe(true);
    expect(savePreferencesInputSchema.safeParse({ preferredRegion: 'in' }).success).toBe(false);
    expect(savePreferencesInputSchema.safeParse({ preferredRegion: 'IND' }).success).toBe(false);
    expect(savePreferencesInputSchema.safeParse({ preferredRegion: '12' }).success).toBe(false);
    expect(
      savePreferencesInputSchema.safeParse({ favoriteGenreIds: [1, 2, 3, 4, 5, 6] }).success,
    ).toBe(false);
  });

  it('validates watchlist toggle and rejects unsafe poster URLs', () => {
    expect(toggleWatchlistInputSchema.safeParse({ movieId: 900001 }).success).toBe(true);
    expect(
      toggleWatchlistInputSchema.safeParse({ movieId: 900001, movie: SAMPLE_METADATA }).success,
    ).toBe(true);
    expect(toggleWatchlistInputSchema.safeParse({ movieId: 0 }).success).toBe(false);
    expect(
      toggleWatchlistInputSchema.safeParse({
        movieId: 900001,
        movie: { ...SAMPLE_METADATA, posterUrl: 'javascript:alert(1)' },
      }).success,
    ).toBe(false);
  });

  it('validates markWatched set/remove actions and rating bounds 1-5 or null', () => {
    expect(
      markWatchedInputSchema.safeParse({
        action: 'set',
        movieId: 900001,
        movie: SAMPLE_METADATA,
        rating: 5,
      }).success,
    ).toBe(true);
    expect(
      markWatchedInputSchema.safeParse({
        action: 'set',
        movieId: 900001,
        movie: SAMPLE_METADATA,
        rating: null,
      }).success,
    ).toBe(true);
    expect(
      markWatchedInputSchema.safeParse({
        action: 'set',
        movieId: 900001,
        movie: SAMPLE_METADATA,
        rating: 0,
      }).success,
    ).toBe(false);
    expect(
      markWatchedInputSchema.safeParse({
        action: 'set',
        movieId: 900001,
        movie: SAMPLE_METADATA,
        rating: 6,
      }).success,
    ).toBe(false);
    expect(markWatchedInputSchema.safeParse({ action: 'remove', movieId: 900001 }).success).toBe(
      true,
    );
  });

  it('maps user preferences safely with defaults', () => {
    expect(mapUserPreferences(undefined)).toEqual(DEFAULT_USER_PREFERENCES);
    expect(
      mapUserPreferences({
        preferredRegion: 'invalid',
        favoriteGenreIds: [878, -1, 'bad'],
        updatedAt: { toMillis: () => 12345 },
      }),
    ).toEqual({
      preferredRegion: 'IN',
      favoriteGenreIds: [878],
      updatedAtMs: 12345,
    });
  });
});
