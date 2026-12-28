import { Timestamp } from 'firebase-admin/firestore';

import {
  computeWeightedScore,
  evaluateMatchStatus,
} from '../matching/scoring.js';
import type { MovieSummary } from '../tmdb/types.js';
import type {
  ParticipantDoc,
  RoomMatchDoc,
  RoomMatchRule,
  RoomMovieDoc,
  RoomStatus,
} from './types.js';

export function isRoomExpired(room: { status: RoomStatus; expiresAt: Timestamp }, nowMs: number): boolean {
  if (room.status === 'expired') {
    return true;
  }
  return room.expiresAt.toMillis() <= nowMs;
}

export function selectNextHostUid(participants: readonly ParticipantDoc[], leavingUid: string): string | null {
  const candidates = participants
    .filter((participant) => participant.status === 'active' && participant.uid !== leavingUid)
    .slice()
    .sort((a, b) => {
      const timeDiff = a.joinedAt.toMillis() - b.joinedAt.toMillis();
      return timeDiff !== 0 ? timeDiff : a.uid.localeCompare(b.uid);
    });

  return candidates[0]?.uid ?? null;
}

export function resolveDisplayName(
  inputName: string | undefined,
  tokenName: unknown,
  isAnonymous: boolean,
): string {
  const fromInput = inputName?.trim();
  if (fromInput && fromInput.length > 0) {
    return fromInput.slice(0, 40);
  }
  if (typeof tokenName === 'string' && tokenName.trim().length > 0) {
    return tokenName.trim().slice(0, 40);
  }
  return isAnonymous ? 'Movie Guest' : 'Movie Lover';
}

export function buildMatchDoc(options: {
  movie: RoomMovieDoc;
  likeCount: number;
  passCount: number;
  activeParticipantCount: number;
  matchRule: RoomMatchRule;
  weightedScore: number;
  matchedAt: Timestamp;
}): RoomMatchDoc | null {
  const { movie, likeCount, passCount, activeParticipantCount, matchRule, weightedScore, matchedAt } =
    options;

  const evaluation = evaluateMatchStatus({
    activeParticipantCount,
    likeCount,
    matchRule,
  });

  if (!evaluation.isMatch) {
    return null;
  }

  return {
    movieId: movie.id,
    title: movie.title,
    posterUrl: movie.posterUrl,
    backdropUrl: movie.backdropUrl,
    releaseYear: movie.releaseYear,
    voteAverage: movie.voteAverage,
    matchType: evaluation.matchType,
    likeCount,
    passCount,
    requiredVotes: evaluation.requiredVotes,
    activeParticipantsAtMatch: activeParticipantCount,
    weightedScore,
    matchedAt,
  };
}

export function recomputeMovieMetrics(options: {
  movie: RoomMovieDoc;
  likeCount: number;
  passCount: number;
  activeParticipantCount: number;
  matchRule: RoomMatchRule;
  existingMatchedAt: Timestamp | null;
  now: Timestamp;
}): {
  weightedScore: number;
  matchDoc: RoomMatchDoc | null;
} {
  const { movie, likeCount, passCount, activeParticipantCount, matchRule, existingMatchedAt, now } =
    options;

  const weightedScore = computeWeightedScore({
    likeCount,
    passCount,
    activeParticipantCount,
    voteAverage: movie.voteAverage,
  });

  const matchDoc = buildMatchDoc({
    movie,
    likeCount,
    passCount,
    activeParticipantCount,
    matchRule,
    weightedScore,
    matchedAt: existingMatchedAt ?? now,
  });

  return { weightedScore, matchDoc };
}

export interface TransactionDocRefLike {
  id?: string;
}

export interface TransactionSnapLike {
  exists: boolean;
}

export interface TransactionLike<TRef = unknown> {
  get: (ref: TRef) => Promise<unknown>;
  set: (ref: TRef, data: never) => unknown;
}

/**
 * Appends new movie documents inside a Firestore transaction while strictly
 * completing ALL `tx.get(...)` reads before ANY `tx.set(...)` writes.
 * Deduplicates against both existing deck docs and repeated IDs in the batch.
 */
export async function appendMoviesBatchInTransaction<TRef>(options: {
  tx: TransactionLike<TRef>;
  getMovieRef: (movieId: number) => TRef;
  movies: readonly MovieSummary[];
  startingOrder: number;
  now: Timestamp;
}): Promise<{ addedCount: number; nextOrder: number }> {
  const { tx, getMovieRef, movies, startingOrder, now } = options;

  // Deduplicate incoming batch while preserving TMDB order.
  const seenBatchIds = new Set<number>();
  const uniqueMovies: { movie: MovieSummary; ref: TRef }[] = [];
  for (const movie of movies) {
    if (seenBatchIds.has(movie.id)) {
      continue;
    }
    seenBatchIds.add(movie.id);
    uniqueMovies.push({ movie, ref: getMovieRef(movie.id) });
  }

  // Pass 1: ALL reads before ANY writes.
  const existingSnaps = (await Promise.all(
    uniqueMovies.map(({ ref }) => tx.get(ref)),
  )) as TransactionSnapLike[];

  // Pass 2: ALL writes after reads complete.
  let addedCount = 0;
  let nextOrder = startingOrder;

  for (let i = 0; i < uniqueMovies.length; i += 1) {
    const entry = uniqueMovies[i]!;
    const snap = existingSnaps[i];
    if (snap?.exists) {
      continue;
    }

    const movieDoc: RoomMovieDoc = {
      ...entry.movie,
      deckOrder: nextOrder,
      likeCount: 0,
      passCount: 0,
      weightedScore: Math.round(entry.movie.voteAverage * 2 * 100) / 100,
      seededAt: now,
    };
    tx.set(entry.ref, movieDoc as never);
    nextOrder += 1;
    addedCount += 1;
  }

  return { addedCount, nextOrder };
}
