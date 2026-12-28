import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  generateRoomCode,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
  ROOM_CODE_PATTERN,
} from '../code.js';
import { fetchRoomDeckPage } from '../deck.js';
import {
  castVoteInputSchema,
  createRoomInputSchema,
  joinRoomInputSchema,
  MAX_ROOM_PARTICIPANTS,
  roomMatchRuleSchema,
} from '../schemas.js';

describe('room code utilities', () => {
  it('generates 6-character unambiguous uppercase codes', () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateRoomCode();
      assert.equal(code.length, ROOM_CODE_LENGTH);
      assert.equal(ROOM_CODE_PATTERN.test(code), true);
      assert.equal(/[01OI]/.test(code), false);
    }
  });

  it('normalizes lowercase and hyphenated invite codes', () => {
    assert.equal(normalizeRoomCode(' k7m-4px '), 'K7M4PX');
    assert.equal(joinRoomInputSchema.parse({ code: 'ab-c23d' }).code, 'ABC23D');
    assert.equal(joinRoomInputSchema.safeParse({ code: '00OO11' }).success, false);
  });
});

describe('room schemas', () => {
  it('defaults to unanimous, 24h TTL, and max 12 participants', () => {
    const parsed = createRoomInputSchema.parse({ name: 'Friday Night' });
    assert.deepEqual(parsed.matchRule, { mode: 'unanimous', thresholdRatio: null });
    assert.equal(parsed.ttlHours, 24);
    assert.equal(parsed.maxParticipants, MAX_ROOM_PARTICIPANTS);
    assert.equal(MAX_ROOM_PARTICIPANTS, 12);
  });

  it('accepts only 50%, 67%, and 75% threshold presets', () => {
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.5 }).success, true);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.67 }).success, true);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.75 }).success, true);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.6 }).success, false);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: null }).success, false);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'unanimous', thresholdRatio: 0.5 }).success, false);
  });

  it('rejects invalid TTL options and participant limits over 12', () => {
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', ttlHours: 12 }).success, false);
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', ttlHours: 6 }).success, true);
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', ttlHours: 48 }).success, true);
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', maxParticipants: 13 }).success, false);
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', maxParticipants: 1 }).success, false);
  });

  it('validates castVote input including clientVoteId idempotency key', () => {
    assert.equal(
      castVoteInputSchema.safeParse({
        roomId: 'room-1',
        movieId: 900001,
        decision: 'like',
        clientVoteId: 'u1:900001:12345',
      }).success,
      true,
    );
    assert.equal(
      castVoteInputSchema.safeParse({
        roomId: 'room-1',
        movieId: 900001,
        decision: 'superlike',
        clientVoteId: 'u1:900001:12345',
      }).success,
      false,
    );
  });
});

describe('room deck seeder (offline fixtures)', () => {
  it('loads all 12 offline fixtures on page 1 with hasMore=false', async () => {
    const deck = await fetchRoomDeckPage({
      filters: { category: 'trending', genreIds: [], minRating: null, year: null },
      page: 1,
      useFixtures: true,
      token: null,
    });
    assert.equal(deck.source, 'fixture');
    assert.equal(deck.movies.length, 12);
    assert.equal(deck.hasMore, false);

    const page2 = await fetchRoomDeckPage({
      filters: { category: 'trending', genreIds: [], minRating: null, year: null },
      page: 2,
      useFixtures: true,
      token: null,
    });
    assert.equal(page2.movies.length, 0);
  });

  it('filters fixtures cleanly by genre and rating', async () => {
    const deck = await fetchRoomDeckPage({
      filters: { category: 'top_rated', genreIds: [878], minRating: 8, year: null },
      page: 1,
      useFixtures: true,
      token: null,
    });
    assert.equal(deck.movies[0]?.title, 'Orbital Horizon');
    assert.ok(deck.movies.every((movie) => movie.genreIds.includes(878) && movie.voteAverage >= 8));
  });
});
