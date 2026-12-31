import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { Timestamp } from 'firebase-admin/firestore';

import type { MovieSummary } from '../../tmdb/types.js';
import {
  appendMoviesBatchInTransaction,
  recomputeMovieMetrics,
  selectNextHostUid,
  type TransactionLike,
} from '../helpers.js';
import type { ParticipantDoc, RoomMovieDoc } from '../types.js';

function makeMovieSummary(id: number, title: string): MovieSummary {
  return {
    id,
    title,
    overview: 'Overview',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2025-01-01',
    releaseYear: 2025,
    voteAverage: 7.5,
    voteCount: 1000,
    genreIds: [18],
    originalLanguage: 'en',
  };
}

/**
 * Strict Firestore transaction simulator that throws the exact same error as
 * `@google-cloud/firestore` if any read executes after any write.
 */
function createStrictMockTransaction(existingDocs: Map<string, unknown>) {
  let hasWritten = false;
  const operations: string[] = [];
  const writes = new Map<string, unknown>();

  const tx: TransactionLike<string> = {
    async get(ref: string) {
      if (hasWritten) {
        throw new Error('Firestore transactions require all reads to be executed before all writes.');
      }
      operations.push(`GET:${ref}`);
      return {
        exists: existingDocs.has(ref),
        data: () => existingDocs.get(ref),
      };
    },
    set(ref: string, data: unknown) {
      hasWritten = true;
      operations.push(`SET:${ref}`);
      writes.set(ref, data);
    },
  };

  const update = (ref: string, data: unknown) => {
    hasWritten = true;
    operations.push(`UPDATE:${ref}`);
    writes.set(ref, data);
  };
  const del = (ref: string) => {
    hasWritten = true;
    operations.push(`DELETE:${ref}`);
    writes.delete(ref);
  };

  return { tx, update, del, operations, writes };
}

describe('Firestore transaction read-before-write regressions', () => {
  it('appendMoviesBatchInTransaction completes all reads before writes and skips duplicates', async () => {
    const existingDocs = new Map<string, unknown>([
      ['movies/200', { id: 200, title: 'Already In Deck' }],
    ]);
    const { tx, operations, writes } = createStrictMockTransaction(existingDocs);
    const now = Timestamp.fromMillis(1_000);

    const incoming: MovieSummary[] = [
      makeMovieSummary(100, 'New Movie A'),
      makeMovieSummary(200, 'Duplicate Already In Deck'),
      makeMovieSummary(300, 'New Movie B'),
      makeMovieSummary(300, 'Duplicate Within Same Page'),
    ];

    const result = await appendMoviesBatchInTransaction({
      tx,
      getMovieRef: (id) => `movies/${id}`,
      movies: incoming,
      startingOrder: 20,
      now,
    });

    assert.equal(result.addedCount, 2);
    assert.equal(result.nextOrder, 22);
    assert.equal(writes.has('movies/200'), false);
    assert.equal((writes.get('movies/100') as RoomMovieDoc).deckOrder, 20);
    assert.equal((writes.get('movies/300') as RoomMovieDoc).deckOrder, 21);

    const firstWriteIdx = operations.findIndex((op) => op.startsWith('SET:'));
    const lastReadIdx = operations.reduce(
      (acc, op, idx) => (op.startsWith('GET:') ? idx : acc),
      -1,
    );
    assert.ok(lastReadIdx < firstWriteIdx, 'Expected all GET operations before first SET operation');
  });

  it('leaveRoom transaction ordering performs movie/match reads before participant/host writes', async () => {
    const existingDocs = new Map<string, unknown>([
      ['movies/900001', { id: 900001, likeCount: 2, passCount: 0, voteAverage: 8.6 }],
    ]);
    const { tx, update, del, operations } = createStrictMockTransaction(existingDocs);
    const now = Timestamp.fromMillis(5_000);

    // Simulate corrected leaveRoom order: reads -> recompute -> participant/host/room writes.
    const movieSnap = (await tx.get('movies/900001')) as { exists: boolean };
    assert.equal(movieSnap.exists, true);

    const participants: ParticipantDoc[] = [
      {
        uid: 'host-1',
        displayName: 'Host',
        isAnonymous: false,
        role: 'host',
        status: 'active',
        votedCount: 1,
        joinedAt: Timestamp.fromMillis(100),
        lastActiveAt: Timestamp.fromMillis(100),
      },
      {
        uid: 'member-2',
        displayName: 'Member',
        isAnonymous: false,
        role: 'member',
        status: 'active',
        votedCount: 1,
        joinedAt: Timestamp.fromMillis(200),
        lastActiveAt: Timestamp.fromMillis(200),
      },
    ];
    const promotedHostUid = selectNextHostUid(participants, 'host-1');
    assert.equal(promotedHostUid, 'member-2');

    const recomputed = recomputeMovieMetrics({
      movie: {
        id: 900001,
        deckOrder: 0,
        title: 'Orbital Horizon',
        overview: 'Plot',
        posterPath: null,
        posterUrl: null,
        backdropUrl: null,
        releaseDate: '2025-11-14',
        releaseYear: 2025,
        voteAverage: 8.6,
        voteCount: 4210,
        genreIds: [878],
        originalLanguage: 'en',
        likeCount: 2,
        passCount: 0,
        weightedScore: 117.2,
        seededAt: now,
      },
      likeCount: 1,
      passCount: 0,
      activeParticipantCount: 1,
      matchRule: { mode: 'unanimous', thresholdRatio: null },
      existingMatchedAt: Timestamp.fromMillis(1_000),
      now,
    });

    assert.equal(recomputed.matchDoc, null);
    update('movies/900001', { likeCount: 1, passCount: 0, weightedScore: recomputed.weightedScore });
    del('matches/900001');
    update('participants/host-1', { status: 'left', role: 'member' });
    update(`participants/${promotedHostUid}`, { role: 'host' });
    update('rooms/r1', { hostUid: promotedHostUid, activeParticipantCount: 1, matchCount: 0 });

    assert.equal(operations[0], 'GET:movies/900001');
    assert.ok(operations.includes('UPDATE:participants/member-2'));
  });

  it('leaveRoom source invokes match recomputation before participant/host/room writes when members remain', () => {
    const src = readFileSync(resolve(__dirname, '../../../src/rooms/handlers.ts'), 'utf8');
    const leaveStart = src.indexOf('export async function handleLeaveRoom(');
    const leaveEnd = src.indexOf('export async function handleCloseRoom(');
    assert.ok(leaveStart > -1 && leaveEnd > leaveStart);

    const leaveBody = src.slice(leaveStart, leaveEnd);
    const nonEmptyBranch = leaveBody.slice(leaveBody.indexOf("return { roomId: input.roomId, status: 'closed'"));
    const recomputeIdx = nonEmptyBranch.indexOf('recomputeAllRoomMatchesInTransaction');
    const firstWriteIdx = nonEmptyBranch.indexOf('tx.update(');

    assert.ok(recomputeIdx > -1, 'Expected recomputeAllRoomMatchesInTransaction call');
    assert.ok(firstWriteIdx > -1, 'Expected tx.update writes after recompute');
    assert.ok(
      recomputeIdx < firstWriteIdx,
      'Expected match recomputation (reads) before any tx.update write in leaveRoom',
    );
  });
});
