import AsyncStorage from '@react-native-async-storage/async-storage';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import {
  enqueuePendingVote,
  flushPendingVotes,
  loadPendingVotes,
  PENDING_VOTES_STORAGE_KEY,
  upsertPendingVote,
} from '@/features/voting/offlineQueue';

jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map<string, string>();
  return {
    getItem: async (key: string) => store.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: async (key: string) => {
      store.delete(key);
    },
  };
});

describe('offline pending vote queue', () => {
  beforeEach(async () => {
    await AsyncStorage.removeItem(PENDING_VOTES_STORAGE_KEY);
    jest.clearAllMocks();
  });

  it('deduplicates repeated votes and keeps latest decision on flip', () => {
    const first = upsertPendingVote([], {
      roomId: 'r1',
      uid: 'u1',
      movieId: 900001,
      decision: 'like',
      clientVoteId: 'id-1',
      nowMs: 100,
    });
    expect(first.nextQueue).toHaveLength(1);

    const repeat = upsertPendingVote(first.nextQueue, {
      roomId: 'r1',
      uid: 'u1',
      movieId: 900001,
      decision: 'like',
      clientVoteId: 'id-2',
      nowMs: 200,
    });
    expect(repeat.nextQueue).toHaveLength(1);
    expect(repeat.item.clientVoteId).toBe('id-1');

    const flipped = upsertPendingVote(repeat.nextQueue, {
      roomId: 'r1',
      uid: 'u1',
      movieId: 900001,
      decision: 'pass',
      clientVoteId: 'id-3',
      nowMs: 300,
    });
    expect(flipped.nextQueue).toHaveLength(1);
    expect(flipped.item.decision).toBe('pass');
    expect(flipped.item.clientVoteId).toBe('id-3');
  });

  it('persists queued votes in AsyncStorage and flushes in FIFO order when online', async () => {
    await enqueuePendingVote({
      roomId: 'r1',
      uid: 'u1',
      movieId: 101,
      decision: 'like',
      clientVoteId: 'c1',
    });
    await enqueuePendingVote({
      roomId: 'r1',
      uid: 'u1',
      movieId: 102,
      decision: 'pass',
      clientVoteId: 'c2',
    });

    const sent: number[] = [];
    const offlineResult = await flushPendingVotes({
      uid: 'u1',
      isOnline: false,
      submit: async (params) => {
        sent.push(params.movieId);
        return {
          movieId: params.movieId,
          decision: params.decision,
          duplicate: false,
          matchCreated: false,
          match: null,
          roomStatus: 'voting',
        };
      },
    });
    expect(offlineResult.syncedCount).toBe(0);
    expect(offlineResult.remaining).toHaveLength(2);
    expect(sent).toEqual([]);

    const onlineResult = await flushPendingVotes({
      uid: 'u1',
      isOnline: true,
      submit: async (params) => {
        sent.push(params.movieId);
        return {
          movieId: params.movieId,
          decision: params.decision,
          duplicate: false,
          matchCreated: false,
          match: null,
          roomStatus: 'voting',
        };
      },
    });

    expect(sent).toEqual([101, 102]);
    expect(onlineResult.syncedCount).toBe(2);
    expect(onlineResult.remaining).toHaveLength(0);
    expect(await loadPendingVotes()).toHaveLength(0);
  });

  it('keeps retryable failures queued and drops terminal closed/expired errors', async () => {
    await enqueuePendingVote({
      roomId: 'r1',
      uid: 'u1',
      movieId: 101,
      decision: 'like',
      clientVoteId: 'c1',
    });
    await enqueuePendingVote({
      roomId: 'r2',
      uid: 'u1',
      movieId: 102,
      decision: 'pass',
      clientVoteId: 'c2',
    });

    const result = await flushPendingVotes({
      uid: 'u1',
      isOnline: true,
      submit: async (params) => {
        if (params.movieId === 101) {
          throw { code: 'functions/unavailable' };
        }
        throw { code: 'functions/failed-precondition' };
      },
    });

    expect(result.syncedCount).toBe(0);
    expect(result.dropped).toHaveLength(1);
    expect(result.dropped[0]?.item.movieId).toBe(102);
    expect(result.remaining).toHaveLength(1);
    expect(result.remaining[0]?.movieId).toBe(101);
    expect(result.remaining[0]?.attempts).toBe(1);

    const persisted = await loadPendingVotes();
    expect(persisted).toHaveLength(1);
    expect(persisted[0]?.movieId).toBe(101);
  });
});
