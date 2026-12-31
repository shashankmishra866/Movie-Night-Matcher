import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { HttpsError } from 'firebase-functions/v2/https';

import {
  enforceRateLimit,
  FirestoreRateLimiter,
  resetRateLimitersForTests,
  resolveRateLimitBackend,
  SlidingWindowRateLimiter,
  type RateLimitDocRef,
  type RateLimitStore,
  type RateLimitWindowDoc,
} from '../rateLimit.js';

function createInMemoryRateLimitStore() {
  const docs = new Map<string, RateLimitWindowDoc>();
  const counts = { reads: 0, writes: 0 };

  const store: RateLimitStore = {
    getDocRef(docId: string): RateLimitDocRef {
      return {
        async get() {
          counts.reads += 1;
          const val = docs.get(docId);
          return { exists: val !== undefined, data: () => val };
        },
        // Attach docId for fake transaction routing below.
        docId,
      } as RateLimitDocRef & { docId: string };
    },
    async runTransaction(fn) {
      return fn({
        async get(ref) {
          counts.reads += 1;
          const id = (ref as RateLimitDocRef & { docId: string }).docId;
          const val = docs.get(id);
          return { exists: val !== undefined, data: () => val };
        },
        set(ref, data) {
          counts.writes += 1;
          const id = (ref as RateLimitDocRef & { docId: string }).docId;
          docs.set(id, data);
        },
      });
    },
  };

  return { store, docs, counts };
}

describe('rateLimit hybrid strategy', () => {
  beforeEach(() => {
    resetRateLimitersForTests();
  });

  it('enforces sliding-window limits and recovers after the window expires', () => {
    const limiter = new SlidingWindowRateLimiter({
      maxRequests: 2,
      windowMs: 1_000,
      message: 'Limited',
    });

    limiter.consume('u1', 100);
    limiter.consume('u1', 500);
    assert.throws(
      () => limiter.consume('u1', 900),
      (err: unknown) => err instanceof HttpsError && err.code === 'resource-exhausted',
    );
    // After window advances, older hit expires cleanly.
    limiter.consume('u1', 1_200);
  });

  it('persists rate limits across separate serverless instances and resets on next window', async () => {
    const { store, counts } = createInMemoryRateLimitStore();
    const policy = { maxRequests: 2, windowMs: 60_000, persistent: true, message: 'Too many' };

    // Instance A consumes 2 requests.
    const instanceA = new FirestoreRateLimiter(store);
    await instanceA.consume({ scope: 'room_join', uid: 'u1', policy, now: 120_000 });
    await instanceA.consume({ scope: 'room_join', uid: 'u1', policy, now: 125_000 });

    // Cold-start Instance B sees the persisted count and blocks request #3.
    const instanceB = new FirestoreRateLimiter(store);
    await assert.rejects(
      () => instanceB.consume({ scope: 'room_join', uid: 'u1', policy, now: 130_000 }),
      (err: unknown) => err instanceof HttpsError && err.code === 'resource-exhausted',
    );

    // Next fixed window resets count cleanly.
    await instanceB.consume({ scope: 'room_join', uid: 'u1', policy, now: 180_001 });
    assert.equal(counts.writes, 3);
  });

  it('amortizes Firestore writes for vote_cast via syncEvery while bounding bursts', async () => {
    const { store, counts } = createInMemoryRateLimitStore();

    for (let i = 0; i < 4; i += 1) {
      await enforceRateLimit({ scope: 'vote_cast', uid: 'voter-1', store, now: 60_000 + i });
    }
    assert.equal(counts.writes, 0);

    // 5th hit persists the batched count of 5 in a single write.
    await enforceRateLimit({ scope: 'vote_cast', uid: 'voter-1', store, now: 60_005 });
    assert.equal(counts.writes, 1);
  });

  it('selects firestore backend automatically on Vercel and memory locally', () => {
    assert.equal(resolveRateLimitBackend({}), 'memory');
    assert.equal(resolveRateLimitBackend({ VERCEL: '1' }), 'firestore');
    assert.equal(resolveRateLimitBackend({ RATE_LIMIT_BACKEND: 'firestore' }), 'firestore');
    assert.equal(resolveRateLimitBackend({ VERCEL: '1', RATE_LIMIT_BACKEND: 'memory' }), 'memory');
  });
});
