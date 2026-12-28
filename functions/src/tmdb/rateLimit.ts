import { HttpsError } from 'firebase-functions/v2/https';

import { TMDB_RATE_LIMIT } from './config.js';

/**
 * Lightweight per-UID sliding-window rate limiter (in-memory per function instance).
 */
export class UserRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;

  constructor(
    maxRequests: number = TMDB_RATE_LIMIT.maxRequests,
    windowMs: number = TMDB_RATE_LIMIT.windowMs,
  ) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  consume(uid: string, now: number = Date.now()): void {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(uid) ?? []).filter((timestamp) => timestamp > cutoff);

    if (recent.length >= this.maxRequests) {
      throw new HttpsError(
        'resource-exhausted',
        'Too many movie requests. Please wait a moment and try again.',
      );
    }

    recent.push(now);
    this.hits.set(uid, recent);
  }

  clear(): void {
    this.hits.clear();
  }
}

export const tmdbRateLimiter = new UserRateLimiter();
