import type { Timestamp } from 'firebase-admin/firestore';

export const PROFILE_DEFAULT_REGION = 'IN';
export const PROFILE_MAX_FAVORITE_GENRES = 5;
export const PROFILE_MIN_RATING = 1;
export const PROFILE_MAX_RATING = 5;

export interface UserPreferencesDoc {
  favoriteGenreIds: number[];
  preferredRegion: string;
  updatedAt: Timestamp;
}

export interface UserPreferencesResult {
  favoriteGenreIds: number[];
  preferredRegion: string;
  unchanged: boolean;
}

export interface SavedMovieSnapshot {
  movieId: number;
  title: string;
  posterPath: string | null;
  posterUrl: string | null;
  releaseYear: number | null;
  voteAverage: number;
  genreIds: number[];
}

export interface WatchlistDoc extends SavedMovieSnapshot {
  addedAt: Timestamp;
}

export interface WatchedDoc extends SavedMovieSnapshot {
  rating: number | null;
  watchedAt: Timestamp;
}

export interface ToggleWatchlistResult {
  movieId: number;
  inWatchlist: boolean;
}

export interface MarkWatchedResult {
  movieId: number;
  watched: boolean;
  rating: number | null;
}
