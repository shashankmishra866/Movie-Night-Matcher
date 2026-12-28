import { describe, expect, it, jest } from '@jest/globals';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';

import { subscribeToMyRooms, subscribeToMyVotes } from '@/features/rooms/subscriptions';
import { getFirebaseDb } from '@/lib/firebase';

jest.mock('@/lib/firebase', () => ({
  getFirebaseDb: jest.fn(() => ({})),
}));

jest.mock('firebase/firestore', () => ({
  collection: jest.fn((...args: unknown[]) => ({ path: args.slice(1).join('/') })),
  doc: jest.fn(),
  limit: jest.fn((n: number) => ({ type: 'limit', n })),
  onSnapshot: jest.fn(() => jest.fn()),
  orderBy: jest.fn((field: string, dir: string) => ({ type: 'orderBy', field, dir })),
  query: jest.fn((ref: unknown, ...constraints: unknown[]) => ({ ref, constraints })),
  where: jest.fn((field: string, op: string, value: unknown) => ({
    type: 'where',
    field,
    op,
    value,
  })),
}));

describe('rooms Firestore subscriptions (security boundaries)', () => {
  it('filters subscribeToMyVotes strictly by caller UID for secret ballots', () => {
    const onData = jest.fn();
    const onError = jest.fn();

    subscribeToMyVotes('room-abc', 'user-123', onData, onError);

    expect(getFirebaseDb).toHaveBeenCalled();
    expect(collection).toHaveBeenCalledWith(expect.anything(), 'rooms', 'room-abc', 'votes');
    expect(where).toHaveBeenCalledWith('uid', '==', 'user-123');
    expect(orderBy).toHaveBeenCalledWith('updatedAt', 'desc');
    expect(query).toHaveBeenCalled();
    expect(onSnapshot).toHaveBeenCalled();
  });

  it('filters subscribeToMyRooms by participantUids array-contains caller UID', () => {
    subscribeToMyRooms('user-123', jest.fn(), jest.fn());
    expect(where).toHaveBeenCalledWith('participantUids', 'array-contains', 'user-123');
  });
});
