import type { CastVoteResponse, RoomMatch, VoteDecision } from '@/features/rooms/types';

export interface PendingVote {
  key: string; // `${roomId}:${uid}:${movieId}`
  roomId: string;
  uid: string;
  movieId: number;
  decision: VoteDecision;
  clientVoteId: string;
  createdAtMs: number;
  attempts: number;
  lastError: string | null;
}

export type VoteSyncStatus = 'idle' | 'syncing' | 'offline' | 'error';

export interface DroppedVoteNotice {
  item: PendingVote;
  reason: string;
}

export interface FlushPendingVotesResult {
  syncedCount: number;
  dropped: DroppedVoteNotice[];
  remaining: PendingVote[];
  latestMatch: RoomMatch | null;
  lastError: string | null;
}

export interface VoteSubmissionOutcome {
  status: 'synced' | 'queued' | 'dropped';
  response?: CastVoteResponse;
  error?: string;
}
