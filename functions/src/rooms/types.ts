import type { Timestamp } from 'firebase-admin/firestore';

import type { MovieListCategory, MovieSummary } from '../tmdb/types.js';

export type RoomStatus = 'lobby' | 'voting' | 'closed' | 'expired';

export type RoomMatchMode = 'unanimous' | 'threshold';

export type ThresholdPreset = 0.5 | 0.67 | 0.75;

export type RoomTtlHours = 6 | 24 | 48;

export type RoomDeckCategory = MovieListCategory | 'discover';

export type ParticipantRole = 'host' | 'member';

export type ParticipantStatus = 'active' | 'left';

export type VoteDecision = 'like' | 'pass';

export type RoomClosedReason = 'host_closed' | 'expired' | 'empty';

export interface RoomMatchRule {
  mode: RoomMatchMode;
  thresholdRatio: ThresholdPreset | null;
}

export interface RoomDeckFilters {
  category: RoomDeckCategory;
  genreIds: number[];
  minRating: number | null;
  year: number | null;
  excludeWatched: boolean;
}

export interface RoomDeckMeta {
  movieCount: number;
  currentTmdbPage: number;
  maxTmdbPages: number;
  hasMore: boolean;
  source: 'tmdb' | 'fixture';
}

export interface RoomDoc {
  code: string;
  name: string;
  hostUid: string;
  status: RoomStatus;
  matchRule: RoomMatchRule;
  deckFilters: RoomDeckFilters;
  deckMeta: RoomDeckMeta;
  participantUids: string[];
  activeParticipantCount: number;
  maxParticipants: number;
  matchCount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  expiresAt: Timestamp;
  closedAt: Timestamp | null;
  closedReason: RoomClosedReason | null;
}

export interface ParticipantDoc {
  uid: string;
  displayName: string;
  isAnonymous: boolean;
  role: ParticipantRole;
  status: ParticipantStatus;
  votedCount: number;
  joinedAt: Timestamp;
  lastActiveAt: Timestamp;
}

export interface RoomMovieDoc extends MovieSummary {
  deckOrder: number;
  likeCount: number;
  passCount: number;
  weightedScore: number;
  seededAt: Timestamp;
}

export interface RoomVoteDoc {
  uid: string;
  movieId: number;
  decision: VoteDecision;
  clientVoteId: string;
  updatedAt: Timestamp;
}

/**
 * Aggregate match document stored in `rooms/{roomId}/matches/{movieId}`.
 * Deliberately excludes individual voter UIDs to preserve secret ballots.
 */
export interface RoomMatchDoc {
  movieId: number;
  title: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseYear: number | null;
  voteAverage: number;
  matchType: RoomMatchMode;
  likeCount: number;
  passCount: number;
  requiredVotes: number;
  activeParticipantsAtMatch: number;
  weightedScore: number;
  matchedAt: Timestamp;
}
