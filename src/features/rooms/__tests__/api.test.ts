import { describe, expect, it, jest } from '@jest/globals';

import { callBackendApi } from '@/lib/api';
import { createRoom, joinRoomByCode, leaveRoom, submitVoteCallable } from '@/features/rooms/api';

jest.mock('@/lib/api', () => ({
  callBackendApi: jest.fn(),
}));

const mockedCallBackendApi = jest.mocked(callBackendApi);

describe('rooms client api', () => {
  it('calls createRoom endpoint with approved room settings', async () => {
    mockedCallBackendApi.mockResolvedValueOnce({
      roomId: 'room-1',
      code: 'K7M4PX',
      status: 'lobby' as const,
      movieCount: 12,
      source: 'fixture' as const,
    });

    const input = {
      name: 'Friday Night',
      matchRule: { mode: 'threshold' as const, thresholdRatio: 0.67 as const },
      deckFilters: {
        category: 'trending' as const,
        genreIds: [],
        minRating: null,
        year: null,
        excludeWatched: false,
      },
      ttlHours: 24 as const,
      maxParticipants: 12,
    };

    const res = await createRoom(input);
    expect(mockedCallBackendApi).toHaveBeenCalledWith('createRoom', input);
    expect(res.code).toBe('K7M4PX');
    expect(res.movieCount).toBe(12);
  });

  it('calls joinRoomByCode and leaveRoom endpoints', async () => {
    mockedCallBackendApi.mockResolvedValueOnce({
      roomId: 'room-1',
      code: 'K7M4PX',
      status: 'lobby' as const,
      alreadyJoined: false,
    });

    const joined = await joinRoomByCode('K7M4PX', 'Alex');
    expect(mockedCallBackendApi).toHaveBeenCalledWith('joinRoomByCode', {
      code: 'K7M4PX',
      displayName: 'Alex',
    });
    expect(joined.roomId).toBe('room-1');

    mockedCallBackendApi.mockResolvedValueOnce({
      roomId: 'room-1',
      status: 'voting' as const,
      left: true,
      nextHostUid: 'u2',
    });
    const left = await leaveRoom('room-1');
    expect(mockedCallBackendApi).toHaveBeenCalledWith('leaveRoom', { roomId: 'room-1' });
    expect(left.left).toBe(true);
    expect(left.nextHostUid).toBe('u2');
  });

  it('normalizes castVote response and match payload', async () => {
    mockedCallBackendApi.mockResolvedValueOnce({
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
    });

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
