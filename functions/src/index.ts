/**
 * Movie Night Matcher — Cloud Functions v2 Entry Point
 *
 * Phase 2:
 * - ./tmdb     — Secret-backed TMDB API v3 proxy with Zod validation, TTL caching,
 *                per-UID rate limiting, and local-emulator offline fixtures.
 *
 * Phase 3:
 * - ./rooms    — Room creation, unique join codes, lobby/lifecycle, deck pagination lock
 * - ./matching — Server-authoritative castVote transaction and match/fallback scoring
 *
 * Phase 4:
 * - ./profile  — Owner-scoped user preferences, atomic watchlist toggle, watched history
 */

export { castVote } from './matching/index.js';
export { markWatched, savePreferences, toggleWatchlist } from './profile/index.js';
export {
  closeRoom,
  createRoom,
  joinRoomByCode,
  leaveRoom,
  loadMoreRoomMovies,
  startRoomVoting,
  updateRoomSettings,
} from './rooms/index.js';
export {
  tmdbDiscoverMovies,
  tmdbGetGenres,
  tmdbGetMovieDetails,
  tmdbGetMovieList,
  tmdbGetTrendingMovies,
  tmdbSearchMovies,
} from './tmdb/index.js';
