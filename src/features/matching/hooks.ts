import { useEffect, useState } from 'react';

import {
  getRoomErrorMessage,
  subscribeToRankedFallbackMovies,
  subscribeToRoomMatches,
  type RoomMatch,
  type RoomMovie,
  type SubscriptionState,
} from '@/features/rooms';

export function useRoomMatches(roomId: string | null): SubscriptionState<RoomMatch[]> {
  const [state, setState] = useState<SubscriptionState<RoomMatch[]>>({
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

    return subscribeToRoomMatches(
      roomId,
      (matches) => {
        setState({
          data: matches,
          status: matches.length > 0 ? 'success' : 'empty',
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

export function useRankedFallbackPicks(
  roomId: string | null,
  maxResults: number = 10,
): SubscriptionState<RoomMovie[]> {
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

    return subscribeToRankedFallbackMovies(
      roomId,
      maxResults,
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
  }, [roomId, maxResults]);

  return state;
}
