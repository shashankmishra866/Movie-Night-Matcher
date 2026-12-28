/**
 * Movie Night Matcher — Cloud Functions v2 Entry Point
 *
 * Phase 2:
 * - ./tmdb     — Secret-backed TMDB API v3 proxy with Zod validation, TTL caching,
 *                per-UID rate limiting, and local-emulator offline fixtures.
 *
 * Planned (Phase 3+):
 * - ./rooms    — Room creation, unique join codes, deck seeding/pagination lock, cleanup
 * - ./matching — Server-authoritative castVote transaction and match/fallback evaluation
 */

export {
  tmdbDiscoverMovies,
  tmdbGetGenres,
  tmdbGetMovieDetails,
  tmdbGetMovieList,
  tmdbGetTrendingMovies,
  tmdbSearchMovies,
} from './tmdb/index.js';
