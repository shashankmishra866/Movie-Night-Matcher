import { collection, doc, getDoc, getDocs, limit, orderBy, query } from 'firebase/firestore';

import { getFirebaseDb } from '@/lib/firebase';

import {
  DEFAULT_USER_PREFERENCES,
  PROFILE_DEFAULT_REGION,
  PROFILE_LIST_LIMIT,
  type SavedMovieSnapshot,
  type UserPreferences,
  type WatchedItem,
  type WatchlistItem,
} from './types';

function toMillis(value: unknown, fallback: number = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    const fn = (value as { toMillis?: unknown }).toMillis;
    if (typeof fn === 'function') {
      return Number(fn.call(value));
    }
  }
  return fallback;
}

function mapSnapshot(id: string, data: Record<string, unknown>): SavedMovieSnapshot {
  const parsedId = typeof data.movieId === 'number' ? data.movieId : Number.parseInt(id, 10);
  return {
    movieId: Number.isInteger(parsedId) && parsedId > 0 ? parsedId : 0,
    title: typeof data.title === 'string' ? data.title : 'Untitled',
    posterPath: typeof data.posterPath === 'string' ? data.posterPath : null,
    posterUrl: typeof data.posterUrl === 'string' ? data.posterUrl : null,
    releaseYear: typeof data.releaseYear === 'number' ? data.releaseYear : null,
    voteAverage: typeof data.voteAverage === 'number' ? data.voteAverage : 0,
    genreIds: Array.isArray(data.genreIds)
      ? data.genreIds.filter((v): v is number => typeof v === 'number')
      : [],
  };
}

export function mapUserPreferences(data: Record<string, unknown> | undefined): UserPreferences {
  if (!data) {
    return DEFAULT_USER_PREFERENCES;
  }
  const region =
    typeof data.preferredRegion === 'string' && /^[A-Z]{2}$/.test(data.preferredRegion)
      ? data.preferredRegion
      : PROFILE_DEFAULT_REGION;
  const favoriteGenreIds = Array.isArray(data.favoriteGenreIds)
    ? data.favoriteGenreIds.filter((v): v is number => typeof v === 'number' && v > 0)
    : [];

  return {
    favoriteGenreIds,
    preferredRegion: region,
    updatedAtMs: toMillis(data.updatedAt),
  };
}

/**
 * Owner-scoped one-shot reads (preferred over persistent realtime listeners
 * so profile/watchlist/watched stay cheap and rely on React Query caching).
 */
export async function fetchUserPreferences(uid: string): Promise<UserPreferences> {
  const db = getFirebaseDb();
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) {
    return DEFAULT_USER_PREFERENCES;
  }
  return mapUserPreferences(snap.data() as Record<string, unknown>);
}

export async function fetchWatchlist(uid: string): Promise<WatchlistItem[]> {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'users', uid, 'watchlist'),
    orderBy('addedAt', 'desc'),
    limit(PROFILE_LIST_LIMIT),
  );
  const snap = await getDocs(q);
  return snap.docs.map((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    return {
      ...mapSnapshot(docSnap.id, data),
      addedAtMs: toMillis(data.addedAt),
    };
  });
}

export async function fetchWatchedHistory(uid: string): Promise<WatchedItem[]> {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'users', uid, 'watched'),
    orderBy('watchedAt', 'desc'),
    limit(PROFILE_LIST_LIMIT),
  );
  const snap = await getDocs(q);
  return snap.docs.map((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    const rawRating = data.rating;
    const rating =
      typeof rawRating === 'number' &&
      Number.isInteger(rawRating) &&
      rawRating >= 1 &&
      rawRating <= 5
        ? rawRating
        : null;
    return {
      ...mapSnapshot(docSnap.id, data),
      rating,
      watchedAtMs: toMillis(data.watchedAt),
    };
  });
}
