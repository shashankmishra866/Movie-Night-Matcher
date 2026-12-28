import { describe, expect, it } from '@jest/globals';

import { computeDisplayRequiredVotes, formatMatchRuleLabel } from '@/features/matching/format';

describe('matching display format helpers', () => {
  it('formats approved match rule presets clearly', () => {
    expect(formatMatchRuleLabel({ mode: 'unanimous', thresholdRatio: null })).toBe('Unanimous');
    expect(formatMatchRuleLabel({ mode: 'threshold', thresholdRatio: 0.5 })).toBe('50% Majority');
    expect(formatMatchRuleLabel({ mode: 'threshold', thresholdRatio: 0.67 })).toBe('67% Threshold');
    expect(formatMatchRuleLabel({ mode: 'threshold', thresholdRatio: 0.75 })).toBe('75% Threshold');
  });

  it('mirrors backend Math.ceil rounding for display hints', () => {
    expect(computeDisplayRequiredVotes(3, { mode: 'threshold', thresholdRatio: 0.5 })).toBe(2);
    expect(computeDisplayRequiredVotes(4, { mode: 'threshold', thresholdRatio: 0.67 })).toBe(3);
    expect(computeDisplayRequiredVotes(5, { mode: 'threshold', thresholdRatio: 0.75 })).toBe(4);
    expect(computeDisplayRequiredVotes(4, { mode: 'unanimous', thresholdRatio: null })).toBe(4);
  });
});
