export interface SpinCandidate {
  movieId: number;
  title: string;
  posterUrl: string | null;
  releaseYear: number | null;
  voteAverage: number;
  isConfirmedMatch: boolean;
}

export interface SpinPool {
  candidates: SpinCandidate[];
  poolType: 'matches' | 'fallback' | 'empty';
}

/**
 * Selects confirmed matches when any exist; otherwise falls back to top ranked picks.
 */
export function buildSpinPool(
  matches: readonly SpinCandidate[],
  fallbacks: readonly SpinCandidate[],
): SpinPool {
  if (matches.length > 0) {
    return { candidates: [...matches], poolType: 'matches' };
  }
  if (fallbacks.length > 0) {
    return { candidates: [...fallbacks], poolType: 'fallback' };
  }
  return { candidates: [], poolType: 'empty' };
}

/**
 * Pure random winner selection helper with injectable RNG for deterministic unit testing.
 */
export function pickSpinWinner(
  candidates: readonly SpinCandidate[],
  rng: () => number = Math.random,
): { winner: SpinCandidate | null; index: number } {
  if (candidates.length === 0) {
    return { winner: null, index: -1 };
  }
  const raw = rng();
  const safeValue = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.999999999) : 0;
  const index = Math.floor(safeValue * candidates.length);
  return { winner: candidates[index] ?? null, index };
}
