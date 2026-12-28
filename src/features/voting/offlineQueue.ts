import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  getRoomErrorMessage,
  isRetryableRoomError,
  isTerminalVoteError,
} from '@/features/rooms/errors';
import type { CastVoteResponse, RoomMatch, VoteDecision } from '@/features/rooms/types';

import type { DroppedVoteNotice, FlushPendingVotesResult, PendingVote } from './types';

export const PENDING_VOTES_STORAGE_KEY = '@mnm/pending-votes-v1';

export function makePendingVoteKey(roomId: string, uid: string, movieId: number): string {
  return `${roomId}:${uid}:${movieId}`;
}

export function makeClientVoteId(uid: string, movieId: number, nowMs: number = Date.now()): string {
  const randomPart = Math.random().toString(36).slice(2, 8);
  return `${uid}:${movieId}:${nowMs}:${randomPart}`;
}

export async function loadPendingVotes(): Promise<PendingVote[]> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_VOTES_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (entry): entry is PendingVote =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as PendingVote).key === 'string' &&
        typeof (entry as PendingVote).roomId === 'string' &&
        typeof (entry as PendingVote).uid === 'string' &&
        typeof (entry as PendingVote).movieId === 'number' &&
        ((entry as PendingVote).decision === 'like' ||
          (entry as PendingVote).decision === 'pass') &&
        typeof (entry as PendingVote).clientVoteId === 'string',
    );
  } catch {
    return [];
  }
}

export async function savePendingVotes(votes: PendingVote[]): Promise<void> {
  if (votes.length === 0) {
    await AsyncStorage.removeItem(PENDING_VOTES_STORAGE_KEY);
    return;
  }
  await AsyncStorage.setItem(PENDING_VOTES_STORAGE_KEY, JSON.stringify(votes));
}

/**
 * Adds or replaces a queued vote keyed by `${roomId}:${uid}:${movieId}`.
 * Rapid flips (like -> pass) replace the previous pending decision so only
 * the latest intent is sent on reconnect without creating duplicates.
 */
export function upsertPendingVote(
  existing: readonly PendingVote[],
  input: {
    roomId: string;
    uid: string;
    movieId: number;
    decision: VoteDecision;
    clientVoteId?: string;
    nowMs?: number;
    lastError?: string | null;
  },
): { nextQueue: PendingVote[]; item: PendingVote } {
  const nowMs = input.nowMs ?? Date.now();
  const key = makePendingVoteKey(input.roomId, input.uid, input.movieId);
  const previous = existing.find((entry) => entry.key === key);

  const item: PendingVote = {
    key,
    roomId: input.roomId,
    uid: input.uid,
    movieId: input.movieId,
    decision: input.decision,
    clientVoteId:
      previous && previous.decision === input.decision
        ? previous.clientVoteId
        : (input.clientVoteId ?? makeClientVoteId(input.uid, input.movieId, nowMs)),
    createdAtMs: previous?.createdAtMs ?? nowMs,
    attempts: previous ? previous.attempts : 0,
    lastError: input.lastError ?? null,
  };

  const nextQueue = [...existing.filter((entry) => entry.key !== key), item].sort(
    (a, b) => a.createdAtMs - b.createdAtMs,
  );
  return { nextQueue, item };
}

export async function enqueuePendingVote(input: {
  roomId: string;
  uid: string;
  movieId: number;
  decision: VoteDecision;
  clientVoteId?: string;
  lastError?: string | null;
}): Promise<PendingVote[]> {
  const existing = await loadPendingVotes();
  const { nextQueue } = upsertPendingVote(existing, input);
  await savePendingVotes(nextQueue);
  return nextQueue;
}

export async function removePendingVote(key: string): Promise<PendingVote[]> {
  const existing = await loadPendingVotes();
  const nextQueue = existing.filter((entry) => entry.key !== key);
  await savePendingVotes(nextQueue);
  return nextQueue;
}

export function getPendingVotesForRoom(
  votes: readonly PendingVote[],
  roomId: string | null,
  uid: string | null,
): PendingVote[] {
  if (!roomId || !uid) {
    return [];
  }
  return votes.filter((entry) => entry.roomId === roomId && entry.uid === uid);
}

/**
 * Sequentially flushes queued votes for a single user in FIFO order.
 * - On success: removes the entry.
 * - On terminal error (room closed/expired/revoked): drops entry & records notice.
 * - On retryable error (offline/network/unavailable): keeps entry queued with incremented attempts.
 */
export async function flushPendingVotes(options: {
  uid: string;
  isOnline: boolean;
  submit: (params: {
    roomId: string;
    movieId: number;
    decision: VoteDecision;
    clientVoteId: string;
  }) => Promise<CastVoteResponse>;
}): Promise<FlushPendingVotesResult> {
  const { uid, isOnline, submit } = options;
  const allVotes = await loadPendingVotes();

  if (!isOnline) {
    return {
      syncedCount: 0,
      dropped: [],
      remaining: allVotes,
      latestMatch: null,
      lastError: null,
    };
  }

  let syncedCount = 0;
  let latestMatch: RoomMatch | null = null;
  let lastError: string | null = null;
  const dropped: DroppedVoteNotice[] = [];
  const nextAll: PendingVote[] = [];

  for (const item of allVotes) {
    if (item.uid !== uid) {
      nextAll.push(item);
      continue;
    }

    try {
      const response = await submit({
        roomId: item.roomId,
        movieId: item.movieId,
        decision: item.decision,
        clientVoteId: item.clientVoteId,
      });
      syncedCount += 1;
      if (response.matchCreated && response.match) {
        latestMatch = response.match;
      }
    } catch (error) {
      const message = getRoomErrorMessage(error);
      if (isTerminalVoteError(error)) {
        dropped.push({ item, reason: message });
        lastError = message;
      } else if (isRetryableRoomError(error)) {
        nextAll.push({
          ...item,
          attempts: item.attempts + 1,
          lastError: message,
        });
        lastError = message;
      } else {
        nextAll.push({
          ...item,
          attempts: item.attempts + 1,
          lastError: message,
        });
        lastError = message;
      }
    }
  }

  await savePendingVotes(nextAll);

  return {
    syncedCount,
    dropped,
    remaining: nextAll,
    latestMatch,
    lastError,
  };
}
