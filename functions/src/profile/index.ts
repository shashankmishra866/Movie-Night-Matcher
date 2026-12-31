import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { HttpsError, onCall, type CallableRequest } from 'firebase-functions/v2/https';

import { getAdminDb } from '../lib/admin.js';
import { enforceRateLimit } from '../lib/rateLimit.js';
import type { VerifiedRequestAuth } from '../lib/types.js';
import {
  markWatchedInputSchema,
  savePreferencesInputSchema,
  toggleWatchlistInputSchema,
  type SavedMovieSnapshotInput,
} from './schemas.js';
import {
  PROFILE_DEFAULT_REGION,
  type MarkWatchedResult,
  type SavedMovieSnapshot,
  type ToggleWatchlistResult,
  type UserPreferencesDoc,
  type UserPreferencesResult,
  type WatchedDoc,
  type WatchlistDoc,
} from './types.js';

const PROFILE_CALLABLE_OPTIONS = {
  maxInstances: 5,
};

function requireAuthUid(request: CallableRequest<unknown>): string {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to manage your profile.');
  }
  return uid;
}

function parseInput<T>(
  schema: {
    safeParse: (
      data: unknown,
    ) =>
      | { success: true; data: T }
      | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
  },
  raw: unknown,
): T {
  const result = schema.safeParse(raw ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    const message = first
      ? `${first.path.join('.') || 'input'}: ${first.message}`
      : 'Invalid request.';
    throw new HttpsError('invalid-argument', message);
  }
  return result.data;
}

export function normalizeGenreIds(genreIds: readonly number[]): number[] {
  return [...new Set(genreIds)].sort((a, b) => a - b);
}

export function preferencesAreEqual(
  existing: Partial<UserPreferencesDoc> | undefined,
  nextGenreIds: readonly number[],
  nextRegion: string,
): boolean {
  if (!existing) {
    return false;
  }
  if ((existing.preferredRegion ?? PROFILE_DEFAULT_REGION) !== nextRegion) {
    return false;
  }
  const existingGenres = Array.isArray(existing.favoriteGenreIds)
    ? normalizeGenreIds(existing.favoriteGenreIds)
    : [];
  if (existingGenres.length !== nextGenreIds.length) {
    return false;
  }
  return existingGenres.every((id, index) => id === nextGenreIds[index]);
}

function buildMovieSnapshot(movieId: number, movie: SavedMovieSnapshotInput): SavedMovieSnapshot {
  return {
    movieId,
    title: movie.title,
    posterPath: movie.posterPath ?? null,
    posterUrl: movie.posterUrl ?? null,
    releaseYear: movie.releaseYear ?? null,
    voteAverage: Math.round(movie.voteAverage * 10) / 10,
    genreIds: normalizeGenreIds(movie.genreIds),
  };
}

/**
 * Minimal Firestore interfaces so unit tests can assert exact read/write counts
 * and transactional atomicity without touching network or emulator state.
 */
export interface ProfileDocSnapshot<T> {
  exists: boolean;
  data(): T | undefined;
}

export interface ProfileDocRef<T> {
  get(): Promise<ProfileDocSnapshot<T>>;
  set(data: T, options?: { merge?: boolean }): Promise<unknown>;
  delete(): Promise<unknown>;
}

export interface ProfileTransaction<T> {
  get(ref: ProfileDocRef<T>): Promise<ProfileDocSnapshot<T>>;
  set(ref: ProfileDocRef<T>, data: T): unknown;
  delete(ref: ProfileDocRef<T>): unknown;
}

export async function handleSavePreferences(
  request: { auth?: { uid?: string } | null; data: unknown },
  getUserRef: (uid: string) => ProfileDocRef<UserPreferencesDoc>,
): Promise<UserPreferencesResult> {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to manage your profile.');
  }

  const input = parseInput(savePreferencesInputSchema, request.data);
  const favoriteGenreIds = normalizeGenreIds(input.favoriteGenreIds);
  const preferredRegion = input.preferredRegion;
  const userRef = getUserRef(uid);

  const existingSnap = await userRef.get();
  if (existingSnap.exists && preferencesAreEqual(existingSnap.data(), favoriteGenreIds, preferredRegion)) {
    return {
      favoriteGenreIds,
      preferredRegion,
      unchanged: true,
    };
  }

  await userRef.set(
    {
      favoriteGenreIds,
      preferredRegion,
      updatedAt: Timestamp.now(),
    },
    { merge: true },
  );

  return {
    favoriteGenreIds,
    preferredRegion,
    unchanged: false,
  };
}

export async function handleToggleWatchlist(
  request: { auth?: { uid?: string } | null; data: unknown },
  getWatchlistRef: (uid: string, movieId: number) => ProfileDocRef<WatchlistDoc>,
  runTx: <R>(fn: (tx: ProfileTransaction<WatchlistDoc>) => Promise<R>) => Promise<R>,
): Promise<ToggleWatchlistResult> {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to manage your profile.');
  }

  const input = parseInput(toggleWatchlistInputSchema, request.data);
  const itemRef = getWatchlistRef(uid, input.movieId);

  return runTx(async (tx) => {
    const existing = await tx.get(itemRef);
    if (existing.exists) {
      tx.delete(itemRef);
      return { movieId: input.movieId, inWatchlist: false };
    }

    if (!input.movie) {
      throw new HttpsError(
        'invalid-argument',
        'Movie metadata is required when adding a movie to the watchlist.',
      );
    }

    tx.set(itemRef, {
      ...buildMovieSnapshot(input.movieId, input.movie),
      addedAt: Timestamp.now(),
    });
    return { movieId: input.movieId, inWatchlist: true };
  });
}

export async function handleMarkWatched(
  request: { auth?: { uid?: string } | null; data: unknown },
  getWatchedRef: (uid: string, movieId: number) => ProfileDocRef<WatchedDoc>,
): Promise<MarkWatchedResult> {
  const uid = request.auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to manage your profile.');
  }

  const input = parseInput(markWatchedInputSchema, request.data);
  const itemRef = getWatchedRef(uid, input.movieId);

  if (input.action === 'remove') {
    await itemRef.delete();
    return { movieId: input.movieId, watched: false, rating: null };
  }

  const rating = input.rating ?? null;
  await itemRef.set({
    ...buildMovieSnapshot(input.movieId, input.movie),
    rating,
    watchedAt: Timestamp.now(),
  });
  return { movieId: input.movieId, watched: true, rating };
}

function getUserDocRef(db: Firestore, uid: string) {
  return db.collection('users').doc(uid);
}

function toAuth(request: CallableRequest<unknown>): VerifiedRequestAuth | null {
  if (!request.auth?.uid) {
    return null;
  }
  return {
    uid: request.auth.uid,
    isAnonymous: request.auth.token.firebase?.sign_in_provider === 'anonymous',
    name: typeof request.auth.token.name === 'string' ? request.auth.token.name : null,
  };
}

export async function executeSavePreferences(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
): Promise<UserPreferencesResult> {
  if (!auth?.uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to manage your profile.');
  }
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'profile_write', uid: auth.uid, getDb: () => db });
  return handleSavePreferences(
    { auth, data },
    (uid) => getUserDocRef(db, uid) as unknown as ProfileDocRef<UserPreferencesDoc>,
  );
}

export async function executeToggleWatchlist(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
): Promise<ToggleWatchlistResult> {
  if (!auth?.uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to manage your profile.');
  }
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'profile_write', uid: auth.uid, getDb: () => db });
  return handleToggleWatchlist(
    { auth, data },
    (uid, movieId) =>
      getUserDocRef(db, uid)
        .collection('watchlist')
        .doc(String(movieId)) as unknown as ProfileDocRef<WatchlistDoc>,
    (fn) => db.runTransaction((tx) => fn(tx as unknown as ProfileTransaction<WatchlistDoc>)),
  );
}

export async function executeMarkWatched(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
): Promise<MarkWatchedResult> {
  if (!auth?.uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to manage your profile.');
  }
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'profile_write', uid: auth.uid, getDb: () => db });
  return handleMarkWatched(
    { auth, data },
    (uid, movieId) =>
      getUserDocRef(db, uid)
        .collection('watched')
        .doc(String(movieId)) as unknown as ProfileDocRef<WatchedDoc>,
  );
}

export const savePreferences = onCall(
  PROFILE_CALLABLE_OPTIONS,
  (request): Promise<UserPreferencesResult> => {
    requireAuthUid(request);
    return executeSavePreferences(toAuth(request), request.data);
  },
);

export const toggleWatchlist = onCall(
  PROFILE_CALLABLE_OPTIONS,
  (request): Promise<ToggleWatchlistResult> => {
    requireAuthUid(request);
    return executeToggleWatchlist(toAuth(request), request.data);
  },
);

export const markWatched = onCall(
  PROFILE_CALLABLE_OPTIONS,
  (request): Promise<MarkWatchedResult> => {
    requireAuthUid(request);
    return executeMarkWatched(toAuth(request), request.data);
  },
);
