import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HttpsError } from 'firebase-functions/v2/https';

import {
  handleMarkWatched,
  handleSavePreferences,
  handleToggleWatchlist,
  normalizeGenreIds,
  preferencesAreEqual,
  type ProfileDocRef,
  type ProfileTransaction,
} from '../index.js';
import {
  markWatchedInputSchema,
  savePreferencesInputSchema,
  toggleWatchlistInputSchema,
} from '../schemas.js';
import type { UserPreferencesDoc, WatchedDoc, WatchlistDoc } from '../types.js';

const SAMPLE_MOVIE = {
  title: 'Orbital Horizon',
  posterPath: '/orbital.jpg',
  posterUrl: 'https://image.tmdb.org/t/p/w500/orbital.jpg',
  releaseYear: 2025,
  voteAverage: 8.64,
  genreIds: [878, 53, 878],
};

function createFakeDocRef<T>(store: Map<string, T>, path: string) {
  const counts = { gets: 0, sets: 0, deletes: 0 };
  const ref: ProfileDocRef<T> = {
    async get() {
      counts.gets += 1;
      const val = store.get(path);
      return {
        exists: val !== undefined,
        data: () => val,
      };
    },
    async set(data: T) {
      counts.sets += 1;
      store.set(path, data);
    },
    async delete() {
      counts.deletes += 1;
      store.delete(path);
    },
  };
  return { ref, counts, path };
}

function createFakeTx<T>(store: Map<string, T>, pathForRef: (ref: ProfileDocRef<T>) => string) {
  const counts = { txGets: 0, txSets: 0, txDeletes: 0 };
  const tx: ProfileTransaction<T> = {
    async get(ref) {
      counts.txGets += 1;
      const path = pathForRef(ref);
      const val = store.get(path);
      return { exists: val !== undefined, data: () => val };
    },
    set(ref, data) {
      counts.txSets += 1;
      store.set(pathForRef(ref), data);
    },
    delete(ref) {
      counts.txDeletes += 1;
      store.delete(pathForRef(ref));
    },
  };
  return { tx, counts };
}

describe('profile schemas', () => {
  it('defaults preferredRegion to IN and validates ISO code and genre cap', () => {
    const defaulted = savePreferencesInputSchema.parse({});
    assert.equal(defaulted.preferredRegion, 'IN');
    assert.deepEqual(defaulted.favoriteGenreIds, []);

    assert.equal(
      savePreferencesInputSchema.safeParse({ preferredRegion: 'US', favoriteGenreIds: [28, 18] })
        .success,
      true,
    );
    assert.equal(savePreferencesInputSchema.safeParse({ preferredRegion: 'in' }).success, false);
    assert.equal(savePreferencesInputSchema.safeParse({ preferredRegion: 'IND' }).success, false);
    assert.equal(savePreferencesInputSchema.safeParse({ preferredRegion: '1A' }).success, false);
    assert.equal(
      savePreferencesInputSchema.safeParse({ favoriteGenreIds: [1, 2, 3, 4, 5, 6] }).success,
      false,
    );
  });

  it('validates watchlist and watched schemas including optional 1-5 rating and null', () => {
    assert.equal(toggleWatchlistInputSchema.safeParse({ movieId: 900001 }).success, true);
    assert.equal(
      toggleWatchlistInputSchema.safeParse({ movieId: -5, movie: SAMPLE_MOVIE }).success,
      false,
    );
    assert.equal(
      toggleWatchlistInputSchema.safeParse({
        movieId: 900001,
        movie: { ...SAMPLE_MOVIE, posterUrl: 'javascript:alert(1)' },
      }).success,
      false,
    );

    assert.equal(
      markWatchedInputSchema.safeParse({
        action: 'set',
        movieId: 900001,
        movie: SAMPLE_MOVIE,
        rating: 5,
      }).success,
      true,
    );
    assert.equal(
      markWatchedInputSchema.safeParse({
        action: 'set',
        movieId: 900001,
        movie: SAMPLE_MOVIE,
        rating: null,
      }).success,
      true,
    );
    assert.equal(
      markWatchedInputSchema.safeParse({
        action: 'set',
        movieId: 900001,
        movie: SAMPLE_MOVIE,
        rating: 0,
      }).success,
      false,
    );
    assert.equal(
      markWatchedInputSchema.safeParse({
        action: 'set',
        movieId: 900001,
        movie: SAMPLE_MOVIE,
        rating: 6,
      }).success,
      false,
    );
    assert.equal(
      markWatchedInputSchema.safeParse({
        action: 'remove',
        movieId: 900001,
      }).success,
      true,
    );
  });
});

describe('profile handlers security & performance', () => {
  it('rejects unauthenticated requests across all three handlers', async () => {
    const store = new Map<string, unknown>();
    await assert.rejects(
      () =>
        handleSavePreferences({ auth: null, data: {} }, (uid) =>
          createFakeDocRef(store as Map<string, UserPreferencesDoc>, `users/${uid}`).ref,
        ),
      (err: unknown) => err instanceof HttpsError && err.code === 'unauthenticated',
    );
    await assert.rejects(
      () =>
        handleToggleWatchlist(
          { auth: null, data: { movieId: 1 } },
          (uid, movieId) =>
            createFakeDocRef(store as Map<string, WatchlistDoc>, `users/${uid}/watchlist/${movieId}`)
              .ref,
          async (fn) => fn(createFakeTx(store as Map<string, WatchlistDoc>, () => '').tx),
        ),
      (err: unknown) => err instanceof HttpsError && err.code === 'unauthenticated',
    );
    await assert.rejects(
      () =>
        handleMarkWatched({ auth: null, data: { action: 'remove', movieId: 1 } }, (uid, movieId) =>
          createFakeDocRef(store as Map<string, WatchedDoc>, `users/${uid}/watched/${movieId}`).ref,
        ),
      (err: unknown) => err instanceof HttpsError && err.code === 'unauthenticated',
    );
  });

  it('savePreferences enforces auth UID ownership, normalizes genres, and skips redundant writes', async () => {
    const store = new Map<string, UserPreferencesDoc>();
    let targetPath = '';
    let lastCounts = { gets: 0, sets: 0, deletes: 0 };

    const getRef = (uid: string) => {
      targetPath = `users/${uid}`;
      const fake = createFakeDocRef(store, targetPath);
      lastCounts = fake.counts;
      return fake.ref;
    };

    // Extra uid field in payload is ignored; path strictly uses auth.uid.
    const first = await handleSavePreferences(
      {
        auth: { uid: 'user-owner' },
        data: { uid: 'victim-uid', preferredRegion: 'IN', favoriteGenreIds: [878, 28, 878] },
      },
      getRef,
    );
    assert.equal(targetPath, 'users/user-owner');
    assert.equal(first.unchanged, false);
    assert.deepEqual(first.favoriteGenreIds, [28, 878]);
    assert.deepEqual(lastCounts, { gets: 1, sets: 1, deletes: 0 });

    // Repeating with equivalent unsorted/duplicate genres performs ZERO writes.
    const second = await handleSavePreferences(
      {
        auth: { uid: 'user-owner' },
        data: { preferredRegion: 'IN', favoriteGenreIds: [878, 28] },
      },
      getRef,
    );
    assert.equal(second.unchanged, true);
    assert.deepEqual(lastCounts, { gets: 1, sets: 0, deletes: 0 });

    assert.equal(preferencesAreEqual(store.get('users/user-owner'), [28, 878], 'IN'), true);
    assert.equal(preferencesAreEqual(store.get('users/user-owner'), [28, 878], 'US'), false);
    assert.deepEqual(normalizeGenreIds([53, 18, 53]), [18, 53]);
  });

  it('toggleWatchlist adds and removes atomically in a single transaction', async () => {
    const store = new Map<string, WatchlistDoc>();
    const refPaths = new WeakMap<ProfileDocRef<WatchlistDoc>, string>();
    let txCounts = { txGets: 0, txSets: 0, txDeletes: 0 };

    const getRef = (uid: string, movieId: number) => {
      const path = `users/${uid}/watchlist/${movieId}`;
      const fake = createFakeDocRef(store, path);
      refPaths.set(fake.ref, path);
      return fake.ref;
    };

    const runTx = async <R>(fn: (tx: ProfileTransaction<WatchlistDoc>) => Promise<R>) => {
      const fakeTx = createFakeTx(store, (ref) => refPaths.get(ref) ?? '');
      txCounts = fakeTx.counts;
      return fn(fakeTx.tx);
    };

    // Missing movie metadata when adding is rejected.
    await assert.rejects(
      () =>
        handleToggleWatchlist(
          { auth: { uid: 'user-a' }, data: { movieId: 900001 } },
          getRef,
          runTx,
        ),
      (err: unknown) => err instanceof HttpsError && err.code === 'invalid-argument',
    );

    // Add -> 1 tx read + 1 tx set.
    const added = await handleToggleWatchlist(
      {
        auth: { uid: 'user-a' },
        data: { movieId: 900001, movie: SAMPLE_MOVIE },
      },
      getRef,
      runTx,
    );
    assert.deepEqual(added, { movieId: 900001, inWatchlist: true });
    assert.deepEqual(txCounts, { txGets: 1, txSets: 1, txDeletes: 0 });
    assert.equal(store.get('users/user-a/watchlist/900001')?.voteAverage, 8.6);
    assert.deepEqual(store.get('users/user-a/watchlist/900001')?.genreIds, [53, 878]);

    // Remove -> 1 tx read + 1 tx delete (no movie metadata required).
    const removed = await handleToggleWatchlist(
      { auth: { uid: 'user-a' }, data: { movieId: 900001 } },
      getRef,
      runTx,
    );
    assert.deepEqual(removed, { movieId: 900001, inWatchlist: false });
    assert.deepEqual(txCounts, { txGets: 1, txSets: 0, txDeletes: 1 });
    assert.equal(store.has('users/user-a/watchlist/900001'), false);
  });

  it('markWatched sets/updates with 0 reads + 1 write and removes with 0 reads + 1 delete', async () => {
    const store = new Map<string, WatchedDoc>();
    let lastCounts = { gets: 0, sets: 0, deletes: 0 };

    const getRef = (uid: string, movieId: number) => {
      const fake = createFakeDocRef(store, `users/${uid}/watched/${movieId}`);
      lastCounts = fake.counts;
      return fake.ref;
    };

    const rated = await handleMarkWatched(
      {
        auth: { uid: 'user-a' },
        data: { action: 'set', movieId: 900001, movie: SAMPLE_MOVIE, rating: 4 },
      },
      getRef,
    );
    assert.deepEqual(rated, { movieId: 900001, watched: true, rating: 4 });
    assert.deepEqual(lastCounts, { gets: 0, sets: 1, deletes: 0 });

    const unrated = await handleMarkWatched(
      {
        auth: { uid: 'user-a' },
        data: { action: 'set', movieId: 900001, movie: SAMPLE_MOVIE, rating: null },
      },
      getRef,
    );
    assert.deepEqual(unrated, { movieId: 900001, watched: true, rating: null });
    assert.deepEqual(lastCounts, { gets: 0, sets: 1, deletes: 0 });

    const removed = await handleMarkWatched(
      {
        auth: { uid: 'user-a' },
        data: { action: 'remove', movieId: 900001 },
      },
      getRef,
    );
    assert.deepEqual(removed, { movieId: 900001, watched: false, rating: null });
    assert.deepEqual(lastCounts, { gets: 0, sets: 0, deletes: 1 });
    assert.equal(store.has('users/user-a/watched/900001'), false);
  });
});
