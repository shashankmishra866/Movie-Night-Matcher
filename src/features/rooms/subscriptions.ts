import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type Unsubscribe,
} from 'firebase/firestore';

import { getFirebaseDb } from '@/lib/firebase';

import type { Room, RoomMatch, RoomMovie, RoomParticipant, RoomVote } from './types';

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

function mapRoom(id: string, data: Record<string, unknown>): Room {
  const matchRule = (data.matchRule ?? {}) as Record<string, unknown>;
  const deckFilters = (data.deckFilters ?? {}) as Record<string, unknown>;
  const deckMeta = (data.deckMeta ?? {}) as Record<string, unknown>;

  return {
    id,
    code: String(data.code ?? ''),
    name: String(data.name ?? 'Movie Room'),
    hostUid: String(data.hostUid ?? ''),
    status: (data.status as Room['status']) ?? 'lobby',
    matchRule: {
      mode: matchRule.mode === 'threshold' ? 'threshold' : 'unanimous',
      thresholdRatio:
        matchRule.thresholdRatio === 0.5 ||
        matchRule.thresholdRatio === 0.67 ||
        matchRule.thresholdRatio === 0.75
          ? matchRule.thresholdRatio
          : null,
    },
    deckFilters: {
      category: (deckFilters.category as Room['deckFilters']['category']) ?? 'trending',
      genreIds: Array.isArray(deckFilters.genreIds)
        ? deckFilters.genreIds.filter((v): v is number => typeof v === 'number')
        : [],
      minRating: typeof deckFilters.minRating === 'number' ? deckFilters.minRating : null,
      year: typeof deckFilters.year === 'number' ? deckFilters.year : null,
      excludeWatched: Boolean(deckFilters.excludeWatched),
    },
    deckMeta: {
      movieCount: typeof deckMeta.movieCount === 'number' ? deckMeta.movieCount : 0,
      currentTmdbPage: typeof deckMeta.currentTmdbPage === 'number' ? deckMeta.currentTmdbPage : 1,
      maxTmdbPages: typeof deckMeta.maxTmdbPages === 'number' ? deckMeta.maxTmdbPages : 1,
      hasMore: Boolean(deckMeta.hasMore),
      source: deckMeta.source === 'fixture' ? 'fixture' : 'tmdb',
    },
    participantUids: Array.isArray(data.participantUids)
      ? data.participantUids.filter((v): v is string => typeof v === 'string')
      : [],
    activeParticipantCount:
      typeof data.activeParticipantCount === 'number' ? data.activeParticipantCount : 0,
    maxParticipants: typeof data.maxParticipants === 'number' ? data.maxParticipants : 12,
    matchCount: typeof data.matchCount === 'number' ? data.matchCount : 0,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
    expiresAtMs: toMillis(data.expiresAt),
    closedAtMs: data.closedAt ? toMillis(data.closedAt) : null,
    closedReason: (data.closedReason as Room['closedReason']) ?? null,
  };
}

function mapParticipant(id: string, data: Record<string, unknown>): RoomParticipant {
  return {
    uid: typeof data.uid === 'string' ? data.uid : id,
    displayName: typeof data.displayName === 'string' ? data.displayName : 'Movie Guest',
    isAnonymous: Boolean(data.isAnonymous),
    role: data.role === 'host' ? 'host' : 'member',
    status: data.status === 'left' ? 'left' : 'active',
    votedCount: typeof data.votedCount === 'number' ? data.votedCount : 0,
    joinedAtMs: toMillis(data.joinedAt),
    lastActiveAtMs: toMillis(data.lastActiveAt),
  };
}

function mapRoomMovie(data: Record<string, unknown>): RoomMovie {
  return {
    id: typeof data.id === 'number' ? data.id : 0,
    deckOrder: typeof data.deckOrder === 'number' ? data.deckOrder : 0,
    title: typeof data.title === 'string' ? data.title : 'Untitled',
    overview: typeof data.overview === 'string' ? data.overview : '',
    posterPath: typeof data.posterPath === 'string' ? data.posterPath : null,
    posterUrl: typeof data.posterUrl === 'string' ? data.posterUrl : null,
    backdropUrl: typeof data.backdropUrl === 'string' ? data.backdropUrl : null,
    releaseDate: typeof data.releaseDate === 'string' ? data.releaseDate : null,
    releaseYear: typeof data.releaseYear === 'number' ? data.releaseYear : null,
    voteAverage: typeof data.voteAverage === 'number' ? data.voteAverage : 0,
    voteCount: typeof data.voteCount === 'number' ? data.voteCount : 0,
    genreIds: Array.isArray(data.genreIds)
      ? data.genreIds.filter((v): v is number => typeof v === 'number')
      : [],
    originalLanguage: typeof data.originalLanguage === 'string' ? data.originalLanguage : 'en',
    likeCount: typeof data.likeCount === 'number' ? data.likeCount : 0,
    passCount: typeof data.passCount === 'number' ? data.passCount : 0,
    weightedScore: typeof data.weightedScore === 'number' ? data.weightedScore : 0,
    seededAtMs: toMillis(data.seededAt),
  };
}

function mapMatch(data: Record<string, unknown>): RoomMatch {
  return {
    movieId: typeof data.movieId === 'number' ? data.movieId : 0,
    title: typeof data.title === 'string' ? data.title : 'Untitled',
    posterUrl: typeof data.posterUrl === 'string' ? data.posterUrl : null,
    backdropUrl: typeof data.backdropUrl === 'string' ? data.backdropUrl : null,
    releaseYear: typeof data.releaseYear === 'number' ? data.releaseYear : null,
    voteAverage: typeof data.voteAverage === 'number' ? data.voteAverage : 0,
    matchType: data.matchType === 'threshold' ? 'threshold' : 'unanimous',
    likeCount: typeof data.likeCount === 'number' ? data.likeCount : 0,
    passCount: typeof data.passCount === 'number' ? data.passCount : 0,
    requiredVotes: typeof data.requiredVotes === 'number' ? data.requiredVotes : 0,
    activeParticipantsAtMatch:
      typeof data.activeParticipantsAtMatch === 'number' ? data.activeParticipantsAtMatch : 0,
    weightedScore: typeof data.weightedScore === 'number' ? data.weightedScore : 0,
    matchedAtMs: toMillis(data.matchedAt),
  };
}

export function subscribeToMyRooms(
  uid: string,
  onData: (rooms: Room[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'rooms'), where('participantUids', 'array-contains', uid));
  return onSnapshot(
    q,
    (snapshot) => {
      const rooms = snapshot.docs
        .map((docSnap) => mapRoom(docSnap.id, docSnap.data() as Record<string, unknown>))
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      onData(rooms);
    },
    onError,
  );
}

export function subscribeToRoom(
  roomId: string,
  onData: (room: Room | null) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  return onSnapshot(
    doc(db, 'rooms', roomId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(mapRoom(snapshot.id, snapshot.data() as Record<string, unknown>));
    },
    onError,
  );
}

export function subscribeToParticipants(
  roomId: string,
  onData: (participants: RoomParticipant[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'rooms', roomId, 'participants'), orderBy('joinedAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((docSnap) =>
          mapParticipant(docSnap.id, docSnap.data() as Record<string, unknown>),
        ),
      );
    },
    onError,
  );
}

export function subscribeToRoomMovies(
  roomId: string,
  onData: (movies: RoomMovie[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(collection(db, 'rooms', roomId, 'movies'), orderBy('deckOrder', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((docSnap) => mapRoomMovie(docSnap.data() as Record<string, unknown>)),
      );
    },
    onError,
  );
}

/**
 * Secret-ballot subscription: strictly filters `where('uid', '==', uid)` so Firestore
 * security rules authorize ONLY the caller's own vote documents.
 */
export function subscribeToMyVotes(
  roomId: string,
  uid: string,
  onData: (votes: RoomVote[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'rooms', roomId, 'votes'),
    where('uid', '==', uid),
    orderBy('updatedAt', 'desc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Record<string, unknown>;
          return {
            uid: String(data.uid ?? uid),
            movieId: typeof data.movieId === 'number' ? data.movieId : 0,
            decision: data.decision === 'pass' ? 'pass' : 'like',
            clientVoteId: typeof data.clientVoteId === 'string' ? data.clientVoteId : '',
            updatedAtMs: toMillis(data.updatedAt),
          };
        }),
      );
    },
    onError,
  );
}

export function subscribeToRoomMatches(
  roomId: string,
  onData: (matches: RoomMatch[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'rooms', roomId, 'matches'),
    orderBy('weightedScore', 'desc'),
    orderBy('matchedAt', 'asc'),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map((docSnap) => mapMatch(docSnap.data() as Record<string, unknown>)));
    },
    onError,
  );
}

/**
 * Uses the Phase 0 composite index (`weightedScore DESC, voteAverage DESC`) for
 * ranked fallback picks when no unanimous/threshold matches exist.
 */
export function subscribeToRankedFallbackMovies(
  roomId: string,
  maxResults: number,
  onData: (movies: RoomMovie[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  const db = getFirebaseDb();
  const q = query(
    collection(db, 'rooms', roomId, 'movies'),
    orderBy('weightedScore', 'desc'),
    orderBy('voteAverage', 'desc'),
    limit(maxResults),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      onData(
        snapshot.docs.map((docSnap) => mapRoomMovie(docSnap.data() as Record<string, unknown>)),
      );
    },
    onError,
  );
}
