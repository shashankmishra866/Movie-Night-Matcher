import type { MovieListCategory, MovieSummary } from '@/features/discovery/types';

export type RoomStatus = 'lobby' | 'voting' | 'closed' | 'expired';

export type RoomMatchMode = 'unanimous' | 'threshold';

export type ThresholdPreset = 0.5 | 0.67 | 0.75;

export type RoomTtlHours = 6 | 24 | 48;

export type RoomDeckCategory = MovieListCategory | 'discover';

export type ParticipantRole = 'host' | 'member';

export type ParticipantStatus = 'active' | 'left';

export type VoteDecision = 'like' | 'pass';

export type RoomClosedReason = 'host_closed' | 'expired' | 'empty';

export const ALLOWED_THRESHOLD_PRESETS: readonly ThresholdPreset[] = [0.5, 0.67, 0.75];
export const ALLOWED_TTL_HOURS: readonly RoomTtlHours[] = [6, 24, 48];
export const MAX_ROOM_PARTICIPANTS = 12;
export const DEFAULT_ROOM_TTL_HOURS: RoomTtlHours = 24;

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

export interface Room {
  id: string;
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
  createdAtMs: number;
  updatedAtMs: number;
  expiresAtMs: number;
  closedAtMs: number | null;
  closedReason: RoomClosedReason | null;
}

export interface RoomParticipant {
  uid: string;
  displayName: string;
  isAnonymous: boolean;
  role: ParticipantRole;
  status: ParticipantStatus;
  votedCount: number;
  joinedAtMs: number;
  lastActiveAtMs: number;
}

export interface RoomMovie extends MovieSummary {
  deckOrder: number;
  likeCount: number;
  passCount: number;
  weightedScore: number;
  seededAtMs: number;
}

export interface RoomVote {
  uid: string;
  movieId: number;
  decision: VoteDecision;
  clientVoteId: string;
  updatedAtMs: number;
}

/**
 * Aggregate confirmed match (never contains individual voter UIDs).
 */
export interface RoomMatch {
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
  matchedAtMs: number;
}

export type SubscriptionStatus = 'loading' | 'success' | 'empty' | 'error';

export interface SubscriptionState<T> {
  data: T;
  status: SubscriptionStatus;
  error: string | null;
}

export interface CreateRoomInput {
  name: string;
  matchRule: RoomMatchRule;
  deckFilters: RoomDeckFilters;
  ttlHours: RoomTtlHours;
  maxParticipants: number;
}

export interface CreateRoomResponse {
  roomId: string;
  code: string;
  status: 'lobby';
  movieCount: number;
  source: 'tmdb' | 'fixture';
}

export interface JoinRoomResponse {
  roomId: string;
  code: string;
  status: RoomStatus;
  alreadyJoined: boolean;
}

export interface CastVoteResponse {
  movieId: number;
  decision: VoteDecision;
  duplicate: boolean;
  matchCreated: boolean;
  match: RoomMatch | null;
  roomStatus: RoomStatus;
}

export interface LoadMoreMoviesResponse {
  addedCount: number;
  hasMore: boolean;
  movieCount: number;
}
