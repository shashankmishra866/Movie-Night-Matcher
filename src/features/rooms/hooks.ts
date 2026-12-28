import { useEffect, useState } from 'react';

import { useAuthStore } from '@/features/auth';

import { getRoomErrorMessage } from './errors';
import {
  subscribeToMyRooms,
  subscribeToMyVotes,
  subscribeToParticipants,
  subscribeToRoom,
  subscribeToRoomMovies,
} from './subscriptions';
import type { Room, RoomMovie, RoomParticipant, RoomVote, SubscriptionState } from './types';

export function useMyRooms(): SubscriptionState<Room[]> {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const [state, setState] = useState<SubscriptionState<Room[]>>({
    data: [],
    status: uid ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!uid) {
      setState({ data: [], status: 'empty', error: null });
      return;
    }
    setState((prev) => ({ ...prev, status: 'loading', error: null }));

    return subscribeToMyRooms(
      uid,
      (rooms) => {
        setState({
          data: rooms,
          status: rooms.length > 0 ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ data: [], status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [uid]);

  return state;
}

export function useRoomSubscription(roomId: string | null): SubscriptionState<Room | null> {
  const [state, setState] = useState<SubscriptionState<Room | null>>({
    data: null,
    status: roomId ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId) {
      setState({ data: null, status: 'empty', error: null });
      return;
    }
    setState({ data: null, status: 'loading', error: null });

    return subscribeToRoom(
      roomId,
      (room) => {
        setState({
          data: room,
          status: room ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ data: null, status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [roomId]);

  return state;
}

export function useRoomParticipants(roomId: string | null): SubscriptionState<RoomParticipant[]> {
  const [state, setState] = useState<SubscriptionState<RoomParticipant[]>>({
    data: [],
    status: roomId ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId) {
      setState({ data: [], status: 'empty', error: null });
      return;
    }
    setState({ data: [], status: 'loading', error: null });

    return subscribeToParticipants(
      roomId,
      (participants) => {
        setState({
          data: participants,
          status: participants.length > 0 ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ data: [], status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [roomId]);

  return state;
}

export function useRoomMovies(roomId: string | null): SubscriptionState<RoomMovie[]> {
  const [state, setState] = useState<SubscriptionState<RoomMovie[]>>({
    data: [],
    status: roomId ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId) {
      setState({ data: [], status: 'empty', error: null });
      return;
    }
    setState({ data: [], status: 'loading', error: null });

    return subscribeToRoomMovies(
      roomId,
      (movies) => {
        setState({
          data: movies,
          status: movies.length > 0 ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ data: [], status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [roomId]);

  return state;
}

export function useMyVotes(roomId: string | null): SubscriptionState<RoomVote[]> {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const [state, setState] = useState<SubscriptionState<RoomVote[]>>({
    data: [],
    status: roomId && uid ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId || !uid) {
      setState({ data: [], status: 'empty', error: null });
      return;
    }
    setState({ data: [], status: 'loading', error: null });

    return subscribeToMyVotes(
      roomId,
      uid,
      (votes) => {
        setState({
          data: votes,
          status: votes.length > 0 ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ data: [], status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [roomId, uid]);

  return state;
}
