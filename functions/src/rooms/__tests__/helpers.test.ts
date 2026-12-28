import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { Timestamp } from 'firebase-admin/firestore';

import {
  buildMatchDoc,
  isRoomExpired,
  recomputeMovieMetrics,
  resolveDisplayName,
  selectNextHostUid,
} from '../helpers.js';
import type { ParticipantDoc, RoomMovieDoc } from '../types.js';

function makeParticipant(uid: string, joinedMs: number, status: 'active' | 'left' = 'active'): ParticipantDoc {
  return {
    uid,
    displayName: uid,
    isAnonymous: false,
    role: 'member',
    status,
    votedCount: 0,
    joinedAt: Timestamp.fromMillis(joinedMs),
    lastActiveAt: Timestamp.fromMillis(joinedMs),
  };
}

function makeMovie(id: number, voteAverage: number): RoomMovieDoc {
  return {
    id,
    deckOrder: 0,
    title: `Movie ${id}`,
    overview: 'Plot',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2025-01-01',
    releaseYear: 2025,
    voteAverage,
    voteCount: 500,
    genreIds: [18],
    originalLanguage: 'en',
    likeCount: 0,
    passCount: 0,
    weightedScore: voteAverage * 2,
    seededAt: Timestamp.fromMillis(0),
  };
}

describe('room lifecycle helpers', () => {
  it('detects room expiration accurately', () => {
    const future = Timestamp.fromMillis(10_000);
    const past = Timestamp.fromMillis(1_000);

    assert.equal(isRoomExpired({ status: 'voting', expiresAt: future }, 5_000), false);
    assert.equal(isRoomExpired({ status: 'voting', expiresAt: past }, 5_000), true);
    assert.equal(isRoomExpired({ status: 'expired', expiresAt: future }, 5_000), true);
  });

  it('selects earliest-joined active participant as next host', () => {
    const participants = [
      makeParticipant('host', 100),
      makeParticipant('left-earliest', 150, 'left'),
      makeParticipant('bob', 300),
      makeParticipant('alice', 200),
    ];
    assert.equal(selectNextHostUid(participants, 'host'), 'alice');
    assert.equal(selectNextHostUid([makeParticipant('host', 100)], 'host'), null);
  });

  it('resolves display names safely with guest fallback', () => {
    assert.equal(resolveDisplayName('  Sam  ', 'Token Name', true), 'Sam');
    assert.equal(resolveDisplayName(undefined, 'Token Name', false), 'Token Name');
    assert.equal(resolveDisplayName(undefined, undefined, true), 'Movie Guest');
    assert.equal(resolveDisplayName(undefined, undefined, false), 'Movie Lover');
  });

  it('builds aggregate match docs with zero individual voter UIDs', () => {
    const now = Timestamp.fromMillis(5_000);
    const match = buildMatchDoc({
      movie: makeMovie(900001, 8.6),
      likeCount: 3,
      passCount: 1,
      activeParticipantCount: 4,
      matchRule: { mode: 'threshold', thresholdRatio: 0.75 },
      weightedScore: 77.2,
      matchedAt: now,
    });

    assert.ok(match);
    assert.equal(match.requiredVotes, 3);
    assert.equal(match.activeParticipantsAtMatch, 4);
    assert.equal('likedByUids' in match, false);
    assert.equal('voters' in match, false);
  });

  it('clears match doc when threshold increases above current likes', () => {
    const now = Timestamp.fromMillis(5_000);
    const result = recomputeMovieMetrics({
      movie: makeMovie(900002, 8.0),
      likeCount: 2,
      passCount: 1,
      activeParticipantCount: 3,
      matchRule: { mode: 'unanimous', thresholdRatio: null },
      existingMatchedAt: Timestamp.fromMillis(1_000),
      now,
    });
    assert.equal(result.matchDoc, null);
  });
});
