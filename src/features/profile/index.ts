export { markWatched, savePreferences, toggleWatchlist } from './api';
export { extractProfileErrorCode, getProfileErrorMessage, isRetryableProfileError } from './errors';
export {
  applyMarkWatchedToCache,
  applyPreferencesToCache,
  applyToggleWatchlistToCache,
  clearProfileCache,
  PROFILE_GC_TIME_MS,
  PROFILE_STALE_TIME_MS,
  profileKeys,
  useEffectiveRegion,
  useMarkWatchedMutation,
  useSavePreferencesMutation,
  useToggleWatchlistMutation,
  useUserPreferencesQuery,
  useWatchedHistoryQuery,
  useWatchlistQuery,
} from './hooks';
export {
  favoriteGenreIdsSchema,
  markWatchedInputSchema,
  markWatchedResultSchema,
  preferredRegionSchema,
  savedMovieMetadataSchema,
  savePreferencesInputSchema,
  savePreferencesResultSchema,
  toggleWatchlistInputSchema,
  toggleWatchlistResultSchema,
  watchedRatingSchema,
} from './schemas';
export {
  fetchUserPreferences,
  fetchWatchedHistory,
  fetchWatchlist,
  mapUserPreferences,
} from './subscriptions';
export {
  DEFAULT_USER_PREFERENCES,
  PROFILE_DEFAULT_REGION,
  PROFILE_LIST_LIMIT,
  PROFILE_MAX_FAVORITE_GENRES,
  PROFILE_MAX_RATING,
  PROFILE_MIN_RATING,
  SUPPORTED_STREAMING_REGIONS,
} from './types';
export type {
  MarkWatchedInput,
  MarkWatchedResult,
  SavedMovieSnapshot,
  SavePreferencesInput,
  SavePreferencesResult,
  ToggleWatchlistInput,
  ToggleWatchlistResult,
  UserPreferences,
  WatchedItem,
  WatchlistItem,
} from './types';
