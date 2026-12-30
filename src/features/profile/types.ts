export const PROFILE_DEFAULT_REGION = 'IN';
export const PROFILE_MAX_FAVORITE_GENRES = 5;
export const PROFILE_MIN_RATING = 1;
export const PROFILE_MAX_RATING = 5;
export const PROFILE_LIST_LIMIT = 100;

export const SUPPORTED_STREAMING_REGIONS: readonly { code: string; label: string }[] = [
  { code: 'IN', label: 'India' },
  { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' },
  { code: 'CA', label: 'Canada' },
  { code: 'AU', label: 'Australia' },
  { code: 'DE', label: 'Germany' },
  { code: 'FR', label: 'France' },
  { code: 'JP', label: 'Japan' },
  { code: 'SG', label: 'Singapore' },
];

export interface UserPreferences {
  favoriteGenreIds: number[];
  preferredRegion: string;
  updatedAtMs: number;
}

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  favoriteGenreIds: [],
  preferredRegion: PROFILE_DEFAULT_REGION,
  updatedAtMs: 0,
};

export interface SavedMovieSnapshot {
  movieId: number;
  title: string;
  posterPath: string | null;
  posterUrl: string | null;
  releaseYear: number | null;
  voteAverage: number;
  genreIds: number[];
}

export interface WatchlistItem extends SavedMovieSnapshot {
  addedAtMs: number;
}

export interface WatchedItem extends SavedMovieSnapshot {
  rating: number | null;
  watchedAtMs: number;
}

export interface SavePreferencesInput {
  favoriteGenreIds: number[];
  preferredRegion: string;
}

export interface SavePreferencesResult {
  favoriteGenreIds: number[];
  preferredRegion: string;
  unchanged: boolean;
}

export interface ToggleWatchlistInput {
  movieId: number;
  movie?: Omit<SavedMovieSnapshot, 'movieId'>;
}

export interface ToggleWatchlistResult {
  movieId: number;
  inWatchlist: boolean;
}

export type MarkWatchedInput =
  | {
      action: 'set';
      movieId: number;
      movie: Omit<SavedMovieSnapshot, 'movieId'>;
      rating?: number | null;
    }
  | {
      action: 'remove';
      movieId: number;
    };

export interface MarkWatchedResult {
  movieId: number;
  watched: boolean;
  rating: number | null;
}
