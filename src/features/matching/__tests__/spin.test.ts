import { describe, expect, it } from '@jest/globals';

import { buildSpinPool, pickSpinWinner, type SpinCandidate } from '@/features/matching/spin';

const MATCH_A: SpinCandidate = {
  movieId: 900001,
  title: 'Orbital Horizon',
  posterUrl: null,
  releaseYear: 2025,
  voteAverage: 8.6,
  isConfirmedMatch: true,
};

const MATCH_B: SpinCandidate = {
  movieId: 900002,
  title: 'Midnight Ramen Club',
  posterUrl: null,
  releaseYear: 2024,
  voteAverage: 8.1,
  isConfirmedMatch: true,
};

const FALLBACK_A: SpinCandidate = {
  movieId: 900003,
  title: 'Velvet Alibi',
  posterUrl: null,
  releaseYear: 2025,
  voteAverage: 7.8,
  isConfirmedMatch: false,
};

describe('Spin to Decide helpers', () => {
  it('prefers confirmed matches when available', () => {
    const pool = buildSpinPool([MATCH_A, MATCH_B], [FALLBACK_A]);
    expect(pool.poolType).toBe('matches');
    expect(pool.candidates).toEqual([MATCH_A, MATCH_B]);
  });

  it('falls back to top ranked picks when there are zero confirmed matches', () => {
    const pool = buildSpinPool([], [FALLBACK_A]);
    expect(pool.poolType).toBe('fallback');
    expect(pool.candidates).toEqual([FALLBACK_A]);
  });

  it('returns an empty pool when neither list has movies', () => {
    const pool = buildSpinPool([], []);
    expect(pool.poolType).toBe('empty');
    expect(pool.candidates).toEqual([]);
  });

  it('selects winners deterministically with injected RNG and clamps out-of-range values', () => {
    expect(pickSpinWinner([], () => 0.5)).toEqual({ winner: null, index: -1 });
    expect(pickSpinWinner([MATCH_A, MATCH_B], () => 0)).toEqual({ winner: MATCH_A, index: 0 });
    expect(pickSpinWinner([MATCH_A, MATCH_B], () => 0.75)).toEqual({ winner: MATCH_B, index: 1 });
    expect(pickSpinWinner([MATCH_A, MATCH_B], () => 1.5)).toEqual({ winner: MATCH_B, index: 1 });
    expect(pickSpinWinner([MATCH_A, MATCH_B], () => -0.2)).toEqual({ winner: MATCH_A, index: 0 });
    expect(pickSpinWinner([MATCH_A, MATCH_B], () => Number.NaN)).toEqual({
      winner: MATCH_A,
      index: 0,
    });
  });
});
