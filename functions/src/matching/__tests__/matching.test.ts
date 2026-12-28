import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  applyVoteDelta,
  computeRequiredVotes,
  computeWeightedScore,
  evaluateMatchStatus,
} from '../scoring.js';

describe('matching required vote rounding', () => {
  it('requires all active participants for unanimous mode', () => {
    assert.equal(
      computeRequiredVotes(4, { mode: 'unanimous', thresholdRatio: null }),
      4,
    );
    assert.equal(
      computeRequiredVotes(2, { mode: 'unanimous', thresholdRatio: null }),
      2,
    );
  });

  it('rounds threshold votes UP using Math.ceil for 50%, 67%, and 75%', () => {
    // 50%
    assert.equal(computeRequiredVotes(3, { mode: 'threshold', thresholdRatio: 0.5 }), 2);
    assert.equal(computeRequiredVotes(4, { mode: 'threshold', thresholdRatio: 0.5 }), 2);
    assert.equal(computeRequiredVotes(5, { mode: 'threshold', thresholdRatio: 0.5 }), 3);

    // 67%
    assert.equal(computeRequiredVotes(3, { mode: 'threshold', thresholdRatio: 0.67 }), 3);
    assert.equal(computeRequiredVotes(4, { mode: 'threshold', thresholdRatio: 0.67 }), 3);
    assert.equal(computeRequiredVotes(6, { mode: 'threshold', thresholdRatio: 0.67 }), 5);

    // 75%
    assert.equal(computeRequiredVotes(2, { mode: 'threshold', thresholdRatio: 0.75 }), 2);
    assert.equal(computeRequiredVotes(3, { mode: 'threshold', thresholdRatio: 0.75 }), 3);
    assert.equal(computeRequiredVotes(4, { mode: 'threshold', thresholdRatio: 0.75 }), 3);
    assert.equal(computeRequiredVotes(5, { mode: 'threshold', thresholdRatio: 0.75 }), 4);
  });
});

describe('evaluateMatchStatus', () => {
  it('blocks confirmed group matches when fewer than 2 active participants exist', () => {
    const solo = evaluateMatchStatus({
      activeParticipantCount: 1,
      likeCount: 1,
      matchRule: { mode: 'unanimous', thresholdRatio: null },
    });
    assert.equal(solo.eligible, false);
    assert.equal(solo.isMatch, false);
  });

  it('triggers unanimous and threshold matches accurately', () => {
    const unanimousMiss = evaluateMatchStatus({
      activeParticipantCount: 3,
      likeCount: 2,
      matchRule: { mode: 'unanimous', thresholdRatio: null },
    });
    assert.equal(unanimousMiss.isMatch, false);
    assert.equal(unanimousMiss.requiredVotes, 3);

    const unanimousHit = evaluateMatchStatus({
      activeParticipantCount: 3,
      likeCount: 3,
      matchRule: { mode: 'unanimous', thresholdRatio: null },
    });
    assert.equal(unanimousHit.isMatch, true);

    const majorityHit = evaluateMatchStatus({
      activeParticipantCount: 5,
      likeCount: 3,
      matchRule: { mode: 'threshold', thresholdRatio: 0.5 },
    });
    assert.equal(majorityHit.isMatch, true);
    assert.equal(majorityHit.requiredVotes, 3);
  });
});

describe('applyVoteDelta & computeWeightedScore', () => {
  it('handles new vote, idempotent duplicate, and like/pass flip safely', () => {
    const firstLike = applyVoteDelta({
      previousDecision: null,
      nextDecision: 'like',
      likeCount: 0,
      passCount: 0,
    });
    assert.deepEqual(firstLike, {
      likeCount: 1,
      passCount: 0,
      votedCountDelta: 1,
      changed: true,
    });

    const repeatLike = applyVoteDelta({
      previousDecision: 'like',
      nextDecision: 'like',
      likeCount: 1,
      passCount: 0,
    });
    assert.deepEqual(repeatLike, {
      likeCount: 1,
      passCount: 0,
      votedCountDelta: 0,
      changed: false,
    });

    const flipToPass = applyVoteDelta({
      previousDecision: 'like',
      nextDecision: 'pass',
      likeCount: 1,
      passCount: 0,
    });
    assert.deepEqual(flipToPass, {
      likeCount: 0,
      passCount: 1,
      votedCountDelta: 0,
      changed: true,
    });
  });

  it('ranks higher approval above lower approval and penalizes passes', () => {
    const consensus = computeWeightedScore({
      likeCount: 3,
      passCount: 0,
      activeParticipantCount: 3,
      voteAverage: 7.0,
    });
    const split = computeWeightedScore({
      likeCount: 2,
      passCount: 1,
      activeParticipantCount: 3,
      voteAverage: 9.0,
    });
    const tiedHighRating = computeWeightedScore({
      likeCount: 2,
      passCount: 0,
      activeParticipantCount: 3,
      voteAverage: 8.5,
    });
    const tiedLowRating = computeWeightedScore({
      likeCount: 2,
      passCount: 0,
      activeParticipantCount: 3,
      voteAverage: 6.5,
    });

    assert.ok(consensus > split);
    assert.ok(tiedHighRating > tiedLowRating);
  });
});
