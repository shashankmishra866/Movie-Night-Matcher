import { useEffect, useState } from 'react';

import {
  getRoomErrorMessage,
  subscribeToRankedFallbackMovies,
  subscribeToRoomMatches,
  type RoomMatch,
  type RoomMovie,
  type SubscriptionState,
} from '@/features/rooms';

type KeyedSubscriptionState<T> = SubscriptionState<T> & { key: string | null };

export function useRoomMatches(roomId: string | null): SubscriptionState<RoomMatch[]> {
  const [state, setState] = useState<KeyedSubscriptionState<RoomMatch[]>>({
    key: roomId,
    data: [],
    status: roomId ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId) {
      return;
    }

    return subscribeToRoomMatches(
      roomId,
      (matches) => {
        setState({
          key: roomId,
          data: matches,
          status: matches.length > 0 ? 'success' : 'empty',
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

export function useRankedFallbackPicks(
  roomId: string | null,
  maxResults: number = 10,
): SubscriptionState<RoomMovie[]> {
  const subKey = roomId ? `${roomId}:${maxResults}` : null;
  const [state, setState] = useState<KeyedSubscriptionState<RoomMovie[]>>({
    key: subKey,
    data: [],
    status: roomId ? 'loading' : 'empty',
    error: null,
  });

  useEffect(() => {
    if (!roomId || !subKey) {
      return;
    }

    return subscribeToRankedFallbackMovies(
      roomId,
      maxResults,
      (movies) => {
        setState({
          key: subKey,
          data: movies,
          status: movies.length > 0 ? 'success' : 'empty',
          error: null,
        });
      },
      (err) => {
        setState({ key: subKey, data: [], status: 'error', error: getRoomErrorMessage(err) });
      },
    );
  }, [roomId, maxResults, subKey]);

  if (!subKey) {
    return { data: [], status: 'empty', error: null };
  }
  if (state.key !== subKey) {
    return { data: [], status: 'loading', error: null };
  }
  return { data: state.data, status: state.status, error: state.error };
}
