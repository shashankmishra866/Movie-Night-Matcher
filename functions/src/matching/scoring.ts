import type { RoomMatchMode, RoomMatchRule, VoteDecision } from '../rooms/types.js';

export const MIN_PARTICIPANTS_FOR_MATCH = 2;

export interface MatchEvaluation {
  isMatch: boolean;
  matchType: RoomMatchMode;
  requiredVotes: number;
  eligible: boolean;
}

export interface VoteDeltaResult {
  likeCount: number;
  passCount: number;
  votedCountDelta: number;
  changed: boolean;
}

/**
 * Computes the minimum number of active-participant likes needed to trigger a match.
 * Threshold mode always rounds UP (`Math.ceil`) to the next whole vote.
 */
export function computeRequiredVotes(
  activeParticipantCount: number,
  matchRule: RoomMatchRule,
): number {
  const safeCount = Math.max(0, Math.floor(activeParticipantCount));
  if (safeCount === 0) {
    return 0;
  }

  if (matchRule.mode === 'unanimous') {
    return safeCount;
  }

  const ratio = matchRule.thresholdRatio ?? 1;
  return Math.min(safeCount, Math.max(1, Math.ceil(safeCount * ratio)));
}

/**
 * Server-authoritative match check.
 * Requires at least 2 active participants before confirming any group match.
 */
export function evaluateMatchStatus(options: {
  activeParticipantCount: number;
  likeCount: number;
  matchRule: RoomMatchRule;
}): MatchEvaluation {
  const { activeParticipantCount, likeCount, matchRule } = options;
  const requiredVotes = computeRequiredVotes(activeParticipantCount, matchRule);
  const eligible = activeParticipantCount >= MIN_PARTICIPANTS_FOR_MATCH;
  const isMatch = eligible && requiredVotes > 0 && likeCount >= requiredVotes;

  return {
    isMatch,
    matchType: matchRule.mode,
    requiredVotes,
    eligible,
  };
}

/**
 * Computes deterministic ranking score for ranked fallback picks and match sorting.
 * Prioritizes active-member approval ratio, breaks ties via TMDB rating, and penalizes passes.
 */
export function computeWeightedScore(options: {
  likeCount: number;
  passCount: number;
  activeParticipantCount: number;
  voteAverage: number;
}): number {
  const { likeCount, passCount, activeParticipantCount, voteAverage } = options;
  const denominator = Math.max(1, activeParticipantCount);
  const approvalRatio = likeCount / denominator;
  const rawScore = approvalRatio * 100 + voteAverage * 2 - passCount * 15;
  return Math.round(rawScore * 100) / 100;
}

/**
 * Applies a vote transition (`null -> vote`, `vote -> same`, or `like <-> pass`)
 * without double-counting movie totals or participant votedCount.
 */
export function applyVoteDelta(options: {
  previousDecision: VoteDecision | null;
  nextDecision: VoteDecision;
  likeCount: number;
  passCount: number;
}): VoteDeltaResult {
  const { previousDecision, nextDecision, likeCount, passCount } = options;

  if (previousDecision === nextDecision) {
    return {
      likeCount,
      passCount,
      votedCountDelta: 0,
      changed: false,
    };
  }

  let nextLikes = likeCount;
  let nextPasses = passCount;
  let votedCountDelta = 0;

  if (previousDecision === null) {
    votedCountDelta = 1;
    if (nextDecision === 'like') {
      nextLikes += 1;
    } else {
      nextPasses += 1;
    }
  } else if (previousDecision === 'like' && nextDecision === 'pass') {
    nextLikes = Math.max(0, nextLikes - 1);
    nextPasses += 1;
  } else if (previousDecision === 'pass' && nextDecision === 'like') {
    nextPasses = Math.max(0, nextPasses - 1);
    nextLikes += 1;
  }

  return {
    likeCount: nextLikes,
    passCount: nextPasses,
    votedCountDelta,
    changed: true,
  };
}
