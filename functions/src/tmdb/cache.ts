import { TMDB_CACHE_MAX_ENTRIES, TMDB_DEFAULT_REGION } from './config.js';
import type { DiscoverMoviesInput, SearchMoviesInput } from './schemas.js';
import type { MovieListCategory } from './types.js';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

/**
 * Bounded in-memory TTL cache for TMDB responses inside Cloud Functions.
 * Keeps Firestore default-deny intact during Phase 2.
 */
export class TtlCache<T = unknown> {
  private readonly store = new Map<string, CacheEntry<T>>();
  private readonly maxEntries: number;

  constructor(maxEntries: number = TMDB_CACHE_MAX_ENTRIES) {
    this.maxEntries = maxEntries;
  }

  get(key: string, now: number = Date.now()): T | undefined {
    const entry = this.store.get(key);
    if (!entry) {
      return undefined;
    }

    if (now >= entry.expiresAt) {
      this.store.delete(key);
      return undefined;
    }

    // Refresh insertion order for lightweight LRU behavior.
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  set(key: string, value: T, ttlMs: number, now: number = Date.now()): void {
    if (ttlMs <= 0) {
      return;
    }

    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, { value, expiresAt: now + ttlMs });
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }
}

export const tmdbCache = new TtlCache();

export function buildTrendingCacheKey(timeWindow: 'day' | 'week', page: number): string {
  return `trending:${timeWindow}:${page}`;
}

export function buildMovieListCacheKey(
  category: MovieListCategory,
  page: number,
  region?: string,
): string {
  if (category === 'trending') {
    return buildTrendingCacheKey('week', page);
  }
  return `list:${category}:${page}:${region ?? TMDB_DEFAULT_REGION}`;
}

export function buildDiscoverCacheKey(input: DiscoverMoviesInput): string {
  const sortedGenres = input.genreIds
    ? [...new Set(input.genreIds)].sort((a, b) => a - b).join('|')
    : '';
  return `discover:${input.page}:${sortedGenres}:${input.year ?? ''}:${input.minRating ?? ''}:${input.sortBy}:${input.region ?? TMDB_DEFAULT_REGION}`;
}

export function buildSearchCacheKey(input: SearchMoviesInput): string {
  return `search:${input.query.toLowerCase()}:${input.page}:${input.year ?? ''}:${input.region ?? TMDB_DEFAULT_REGION}`;
}

export function buildMovieDetailsCacheKey(
  movieId: number,
  region: string = TMDB_DEFAULT_REGION,
): string {
  return `details:${movieId}:${region}`;
}
