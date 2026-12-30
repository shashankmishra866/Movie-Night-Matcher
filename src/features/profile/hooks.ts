import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { useAuthStore } from '@/features/auth';

import { markWatched, savePreferences, toggleWatchlist } from './api';
import { isRetryableProfileError } from './errors';
import { fetchUserPreferences, fetchWatchedHistory, fetchWatchlist } from './subscriptions';
import {
  PROFILE_DEFAULT_REGION,
  type MarkWatchedInput,
  type MarkWatchedResult,
  type SavePreferencesResult,
  type ToggleWatchlistInput,
  type ToggleWatchlistResult,
  type UserPreferences,
  type WatchedItem,
  type WatchlistItem,
} from './types';

export const PROFILE_STALE_TIME_MS = {
  preferences: 10 * 60 * 1000,
  lists: 5 * 60 * 1000,
} as const;

export const PROFILE_GC_TIME_MS = 30 * 60 * 1000;

export const profileKeys = {
  all: ['profile'] as const,
  user: (uid: string | null) => ['profile', uid ?? 'anonymous'] as const,
  preferences: (uid: string | null) => [...profileKeys.user(uid), 'preferences'] as const,
  watchlist: (uid: string | null) => [...profileKeys.user(uid), 'watchlist'] as const,
  watched: (uid: string | null) => [...profileKeys.user(uid), 'watched'] as const,
};

function shouldRetry(failureCount: number, error: unknown): boolean {
  return failureCount < 1 && isRetryableProfileError(error);
}

/**
 * Removes cached profile/watchlist/watched queries on sign-out or account switch
 * so stale data from a previous account can never flash.
 */
export function clearProfileCache(queryClient: QueryClient, uid?: string | null): void {
  queryClient.removeQueries({
    queryKey: uid ? profileKeys.user(uid) : profileKeys.all,
  });
}

export function applyPreferencesToCache(
  queryClient: QueryClient,
  uid: string,
  result: SavePreferencesResult,
): void {
  const key = profileKeys.preferences(uid);
  queryClient.setQueryData<UserPreferences>(key, (prev) => ({
    favoriteGenreIds: result.favoriteGenreIds,
    preferredRegion: result.preferredRegion,
    updatedAtMs: result.unchanged && prev ? prev.updatedAtMs : Date.now(),
  }));
}

export function applyToggleWatchlistToCache(
  queryClient: QueryClient,
  uid: string,
  input: ToggleWatchlistInput,
  result: ToggleWatchlistResult,
): void {
  const key = profileKeys.watchlist(uid);
  const existing = queryClient.getQueryData<WatchlistItem[]>(key);
  if (!existing) {
    void queryClient.invalidateQueries({ queryKey: key });
    return;
  }

  if (!result.inWatchlist) {
    queryClient.setQueryData<WatchlistItem[]>(
      key,
      existing.filter((item) => item.movieId !== result.movieId),
    );
    return;
  }

  if (!input.movie) {
    void queryClient.invalidateQueries({ queryKey: key });
    return;
  }

  const nextItem: WatchlistItem = {
    movieId: result.movieId,
    title: input.movie.title,
    posterPath: input.movie.posterPath ?? null,
    posterUrl: input.movie.posterUrl ?? null,
    releaseYear: input.movie.releaseYear ?? null,
    voteAverage: input.movie.voteAverage,
    genreIds: [...input.movie.genreIds],
    addedAtMs: Date.now(),
  };

  queryClient.setQueryData<WatchlistItem[]>(key, [
    nextItem,
    ...existing.filter((item) => item.movieId !== result.movieId),
  ]);
}

export function applyMarkWatchedToCache(
  queryClient: QueryClient,
  uid: string,
  input: MarkWatchedInput,
  result: MarkWatchedResult,
): void {
  const key = profileKeys.watched(uid);
  const existing = queryClient.getQueryData<WatchedItem[]>(key);
  if (!existing) {
    void queryClient.invalidateQueries({ queryKey: key });
    return;
  }

  if (!result.watched || input.action === 'remove') {
    queryClient.setQueryData<WatchedItem[]>(
      key,
      existing.filter((item) => item.movieId !== result.movieId),
    );
    return;
  }

  const nextItem: WatchedItem = {
    movieId: result.movieId,
    title: input.movie.title,
    posterPath: input.movie.posterPath ?? null,
    posterUrl: input.movie.posterUrl ?? null,
    releaseYear: input.movie.releaseYear ?? null,
    voteAverage: input.movie.voteAverage,
    genreIds: [...input.movie.genreIds],
    rating: result.rating,
    watchedAtMs: Date.now(),
  };

  queryClient.setQueryData<WatchedItem[]>(key, [
    nextItem,
    ...existing.filter((item) => item.movieId !== result.movieId),
  ]);
}

export function useUserPreferencesQuery() {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  return useQuery({
    queryKey: profileKeys.preferences(uid),
    queryFn: () => fetchUserPreferences(uid!),
    enabled: Boolean(uid),
    staleTime: PROFILE_STALE_TIME_MS.preferences,
    gcTime: PROFILE_GC_TIME_MS,
    retry: shouldRetry,
  });
}

export function useEffectiveRegion(): string {
  const prefs = useUserPreferencesQuery();
  const region = prefs.data?.preferredRegion;
  return region && /^[A-Z]{2}$/.test(region) ? region : PROFILE_DEFAULT_REGION;
}

export function useWatchlistQuery() {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  return useQuery({
    queryKey: profileKeys.watchlist(uid),
    queryFn: () => fetchWatchlist(uid!),
    enabled: Boolean(uid),
    staleTime: PROFILE_STALE_TIME_MS.lists,
    gcTime: PROFILE_GC_TIME_MS,
    retry: shouldRetry,
  });
}

export function useWatchedHistoryQuery() {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  return useQuery({
    queryKey: profileKeys.watched(uid),
    queryFn: () => fetchWatchedHistory(uid!),
    enabled: Boolean(uid),
    staleTime: PROFILE_STALE_TIME_MS.lists,
    gcTime: PROFILE_GC_TIME_MS,
    retry: shouldRetry,
  });
}

export function useSavePreferencesMutation() {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: savePreferences,
    onSuccess: (result) => {
      if (uid) {
        applyPreferencesToCache(queryClient, uid, result);
      }
    },
  });
}

export function useToggleWatchlistMutation() {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: toggleWatchlist,
    onSuccess: (result, input) => {
      if (uid) {
        applyToggleWatchlistToCache(queryClient, uid, input, result);
      }
    },
  });
}

export function useMarkWatchedMutation() {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markWatched,
    onSuccess: (result, input) => {
      if (uid) {
        applyMarkWatchedToCache(queryClient, uid, input, result);
      }
    },
  });
}
