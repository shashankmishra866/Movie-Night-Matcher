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

type KeyedSubscriptionState<T> = SubscriptionState<T> & { key: string | null };

export function useMyRooms(): SubscriptionState<Room[]> {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const [state, setState] = useState<KeyedSubscriptionState<Room[]>>({
    key: uid,
    data: [],
    status: uid ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!uid) {
      return;
    }

    return subscribeToMyRooms(
      uid,
      (rooms) => {
        setState({
          key: uid,
          data: rooms,
          status: rooms.length > 0 ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ key: uid, data: [], status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [uid]);

  if (!uid) {
    return { data: [], status: 'empty', error: null };
  }
  if (state.key !== uid) {
    return { data: [], status: 'loading', error: null };
  }
  return { data: state.data, status: state.status, error: state.error };
}

export function useRoomSubscription(roomId: string | null): SubscriptionState<Room | null> {
  const [state, setState] = useState<KeyedSubscriptionState<Room | null>>({
    key: roomId,
    data: null,
    status: roomId ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId) {
      return;
    }

    return subscribeToRoom(
      roomId,
      (room) => {
        setState({
          key: roomId,
          data: room,
          status: room ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ key: roomId, data: null, status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [roomId]);

  if (!roomId) {
    return { data: null, status: 'empty', error: null };
  }
  if (state.key !== roomId) {
    return { data: null, status: 'loading', error: null };
  }
  return { data: state.data, status: state.status, error: state.error };
}

export function useRoomParticipants(roomId: string | null): SubscriptionState<RoomParticipant[]> {
  const [state, setState] = useState<KeyedSubscriptionState<RoomParticipant[]>>({
    key: roomId,
    data: [],
    status: roomId ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId) {
      return;
    }

    return subscribeToParticipants(
      roomId,
      (participants) => {
        setState({
          key: roomId,
          data: participants,
          status: participants.length > 0 ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ key: roomId, data: [], status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [roomId]);

  if (!roomId) {
    return { data: [], status: 'empty', error: null };
  }
  if (state.key !== roomId) {
    return { data: [], status: 'loading', error: null };
  }
  return { data: state.data, status: state.status, error: state.error };
}

export function useRoomMovies(roomId: string | null): SubscriptionState<RoomMovie[]> {
  const [state, setState] = useState<KeyedSubscriptionState<RoomMovie[]>>({
    key: roomId,
    data: [],
    status: roomId ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId) {
      return;
    }

    return subscribeToRoomMovies(
      roomId,
      (movies) => {
        setState({
          key: roomId,
          data: movies,
          status: movies.length > 0 ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ key: roomId, data: [], status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [roomId]);

  if (!roomId) {
    return { data: [], status: 'empty', error: null };
  }
  if (state.key !== roomId) {
    return { data: [], status: 'loading', error: null };
  }
  return { data: state.data, status: state.status, error: state.error };
}

export function useMyVotes(roomId: string | null): SubscriptionState<RoomVote[]> {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const subKey = roomId && uid ? `${roomId}:${uid}` : null;
  const [state, setState] = useState<KeyedSubscriptionState<RoomVote[]>>({
    key: subKey,
    data: [],
    status: subKey ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId || !uid || !subKey) {
      return;
    }

    return subscribeToMyVotes(
      roomId,
      uid,
      (votes) => {
        setState({
          key: subKey,
          data: votes,
          status: votes.length > 0 ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ key: subKey, data: [], status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [roomId, subKey, uid]);

  if (!subKey) {
    return { data: [], status: 'empty', error: null };
  }
  if (state.key !== subKey) {
    return { data: [], status: 'loading', error: null };
  }
  return { data: state.data, status: state.status, error: state.error };
}
