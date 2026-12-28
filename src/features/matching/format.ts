import type { RoomMatchRule } from '@/features/rooms/types';

export function formatMatchRuleLabel(matchRule: RoomMatchRule): string {
  if (matchRule.mode === 'unanimous') {
    return 'Unanimous';
  }
  const pct = Math.round((matchRule.thresholdRatio ?? 1) * 100);
  if (pct === 50) return '50% Majority';
  if (pct === 67) return '67% Threshold';
  if (pct === 75) return '75% Threshold';
  return `${pct}% Threshold`;
}

/**
 * UI display helper only — mirrors the backend formula so lobbies can show
 * "Needs X of Y likes". Authoritative matching ALWAYS runs in Cloud Functions.
 */
export function computeDisplayRequiredVotes(
  activeParticipantCount: number,
  matchRule: RoomMatchRule,
): number {
  const safeCount = Math.max(0, Math.floor(activeParticipantCount));
  if (safeCount === 0) return 0;
  if (matchRule.mode === 'unanimous') return safeCount;
  const ratio = matchRule.thresholdRatio ?? 1;
  return Math.min(safeCount, Math.max(1, Math.ceil(safeCount * ratio)));
}
