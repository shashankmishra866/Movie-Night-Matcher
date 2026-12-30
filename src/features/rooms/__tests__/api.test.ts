import { describe, expect, it, jest } from '@jest/globals';
import { httpsCallable } from 'firebase/functions';

import { createRoom, joinRoomByCode, leaveRoom, submitVoteCallable } from '@/features/rooms/api';
import { getFirebaseFunctions } from '@/lib/firebase';

jest.mock('@/lib/firebase', () => ({
  getFirebaseFunctions: jest.fn(),
}));

jest.mock('firebase/functions', () => ({
  httpsCallable: jest.fn(),
}));

const mockedGetFunctions = jest.mocked(getFirebaseFunctions);
const mockedHttpsCallable = jest.mocked(httpsCallable);

describe('rooms client api', () => {
  it('calls createRoom callable with approved room settings', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({
      data: {
        roomId: 'room-1',
        code: 'K7M4PX',
        status: 'lobby' as const,
        movieCount: 12,
        source: 'fixture' as const,
      },
    }));
    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    const res = await createRoom({
      name: 'Friday Night',
      matchRule: { mode: 'threshold', thresholdRatio: 0.67 },
      deckFilters: {
        category: 'trending',
        genreIds: [],
        minRating: null,
        year: null,
        excludeWatched: false,
      },
      ttlHours: 24,
      maxParticipants: 12,
    });

    expect(mockedHttpsCallable).toHaveBeenCalledWith(expect.anything(), 'createRoom');
    expect(res.code).toBe('K7M4PX');
    expect(res.movieCount).toBe(12);
  });

  it('calls joinRoomByCode and leaveRoom callables', async () => {
    const joinInvoke = jest.fn(async (_data: unknown) => ({
      data: { roomId: 'room-1', code: 'K7M4PX', status: 'lobby' as const, alreadyJoined: false },
    }));
    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(joinInvoke as never);

    const joined = await joinRoomByCode('K7M4PX', 'Alex');
    expect(joinInvoke).toHaveBeenCalledWith({ code: 'K7M4PX', displayName: 'Alex' });
    expect(joined.roomId).toBe('room-1');

    const leaveInvoke = jest.fn(async (_data: unknown) => ({
      data: { roomId: 'room-1', status: 'voting' as const, left: true, nextHostUid: 'u2' },
    }));
    mockedHttpsCallable.mockReturnValue(leaveInvoke as never);
    const left = await leaveRoom('room-1');
    expect(left.left).toBe(true);
    expect(left.nextHostUid).toBe('u2');
  });

  it('normalizes castVote response and match payload', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({
      data: {
        movieId: 900001,
        decision: 'like',
        duplicate: false,
        matchCreated: true,
        roomStatus: 'voting',
        match: {
          movieId: 900001,
          title: 'Orbital Horizon',
          posterUrl: null,
          backdropUrl: null,
          releaseYear: 2025,
          voteAverage: 8.6,
          matchType: 'unanimous',
          likeCount: 2,
          passCount: 0,
          requiredVotes: 2,
          activeParticipantsAtMatch: 2,
          weightedScore: 117.2,
          matchedAt: { seconds: 1000, nanoseconds: 0 },
        },
      },
    }));
    mockedGetFunctions.mockReturnValue({} as never);
    mockedHttpsCallable.mockReturnValue(invoke as never);

    const result = await submitVoteCallable({
      roomId: 'room-1',
      movieId: 900001,
      decision: 'like',
      clientVoteId: 'u1:900001:123',
    });

    expect(result.matchCreated).toBe(true);
    expect(result.match?.matchedAtMs).toBe(1_000_000);
    expect(result.match?.title).toBe('Orbital Horizon');
  });
});
