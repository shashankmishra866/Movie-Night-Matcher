import { httpsCallable } from 'firebase/functions';

import { getFirebaseFunctions } from '@/lib/firebase';

import type {
  CastVoteResponse,
  CreateRoomInput,
  CreateRoomResponse,
  JoinRoomResponse,
  LoadMoreMoviesResponse,
  RoomMatch,
  RoomMatchRule,
  RoomStatus,
  VoteDecision,
} from './types';

function normalizeTimestampMs(raw: unknown): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  if (typeof raw === 'object' && raw !== null) {
    const record = raw as {
      seconds?: unknown;
      _seconds?: unknown;
      nanoseconds?: unknown;
      _nanoseconds?: unknown;
    };
    const secs =
      typeof record.seconds === 'number'
        ? record.seconds
        : typeof record._seconds === 'number'
          ? record._seconds
          : null;
    if (secs !== null) {
      const nanos =
        typeof record.nanoseconds === 'number'
          ? record.nanoseconds
          : typeof record._nanoseconds === 'number'
            ? record._nanoseconds
            : 0;
      return secs * 1000 + Math.floor(nanos / 1_000_000);
    }
  }
  return Date.now();
}

function normalizeMatchPayload(raw: unknown): RoomMatch | null {
  if (typeof raw !== 'object' || raw === null) {
    return null;
  }
  const m = raw as Record<string, unknown>;
  if (typeof m.movieId !== 'number' || typeof m.title !== 'string') {
    return null;
  }
  return {
    movieId: m.movieId,
    title: m.title,
    posterUrl: typeof m.posterUrl === 'string' ? m.posterUrl : null,
    backdropUrl: typeof m.backdropUrl === 'string' ? m.backdropUrl : null,
    releaseYear: typeof m.releaseYear === 'number' ? m.releaseYear : null,
    voteAverage: typeof m.voteAverage === 'number' ? m.voteAverage : 0,
    matchType: m.matchType === 'threshold' ? 'threshold' : 'unanimous',
    likeCount: typeof m.likeCount === 'number' ? m.likeCount : 0,
    passCount: typeof m.passCount === 'number' ? m.passCount : 0,
    requiredVotes: typeof m.requiredVotes === 'number' ? m.requiredVotes : 0,
    activeParticipantsAtMatch:
      typeof m.activeParticipantsAtMatch === 'number' ? m.activeParticipantsAtMatch : 0,
    weightedScore: typeof m.weightedScore === 'number' ? m.weightedScore : 0,
    matchedAtMs: normalizeTimestampMs(m.matchedAt),
  };
}

export async function createRoom(input: CreateRoomInput): Promise<CreateRoomResponse> {
  const callable = httpsCallable<CreateRoomInput, CreateRoomResponse>(
    getFirebaseFunctions(),
    'createRoom',
  );
  const res = await callable(input);
  return res.data;
}

export async function joinRoomByCode(
  code: string,
  displayName?: string,
): Promise<JoinRoomResponse> {
  const payload: { code: string; displayName?: string } = { code };
  if (displayName && displayName.trim().length > 0) {
    payload.displayName = displayName.trim();
  }
  const callable = httpsCallable<typeof payload, JoinRoomResponse>(
    getFirebaseFunctions(),
    'joinRoomByCode',
  );
  const res = await callable(payload);
  return res.data;
}

export async function startRoomVoting(
  roomId: string,
): Promise<{ roomId: string; status: 'voting' }> {
  const callable = httpsCallable<{ roomId: string }, { roomId: string; status: 'voting' }>(
    getFirebaseFunctions(),
    'startRoomVoting',
  );
  const res = await callable({ roomId });
  return res.data;
}

export async function updateRoomSettings(
  roomId: string,
  matchRule: RoomMatchRule,
): Promise<{ roomId: string; matchRule: RoomMatchRule; matchCount: number }> {
  const callable = httpsCallable<
    { roomId: string; matchRule: RoomMatchRule },
    { roomId: string; matchRule: RoomMatchRule; matchCount: number }
  >(getFirebaseFunctions(), 'updateRoomSettings');
  const res = await callable({ roomId, matchRule });
  return res.data;
}

export async function loadMoreRoomMovies(roomId: string): Promise<LoadMoreMoviesResponse> {
  const callable = httpsCallable<{ roomId: string }, LoadMoreMoviesResponse>(
    getFirebaseFunctions(),
    'loadMoreRoomMovies',
  );
  const res = await callable({ roomId });
  return res.data;
}

export async function leaveRoom(
  roomId: string,
): Promise<{ roomId: string; status: RoomStatus; left: boolean; nextHostUid?: string }> {
  const callable = httpsCallable<
    { roomId: string },
    { roomId: string; status: RoomStatus; left: boolean; nextHostUid?: string }
  >(getFirebaseFunctions(), 'leaveRoom');
  const res = await callable({ roomId });
  return res.data;
}

export async function closeRoom(roomId: string): Promise<{ roomId: string; status: RoomStatus }> {
  const callable = httpsCallable<{ roomId: string }, { roomId: string; status: RoomStatus }>(
    getFirebaseFunctions(),
    'closeRoom',
  );
  const res = await callable({ roomId });
  return res.data;
}

export async function submitVoteCallable(params: {
  roomId: string;
  movieId: number;
  decision: VoteDecision;
  clientVoteId: string;
}): Promise<CastVoteResponse> {
  const callable = httpsCallable<typeof params, Record<string, unknown>>(
    getFirebaseFunctions(),
    'castVote',
  );
  const res = await callable(params);
  const data = res.data;

  return {
    movieId: typeof data.movieId === 'number' ? data.movieId : params.movieId,
    decision: data.decision === 'pass' ? 'pass' : 'like',
    duplicate: Boolean(data.duplicate),
    matchCreated: Boolean(data.matchCreated),
    match: normalizeMatchPayload(data.match),
    roomStatus: (data.roomStatus as RoomStatus) ?? 'voting',
  };
}
