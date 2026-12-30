import { useCallback, useEffect, useRef } from 'react';

import { useAuthStore } from '@/features/auth';
import { getRoomErrorMessage, isTerminalVoteError, submitVoteCallable } from '@/features/rooms';
import type { VoteDecision } from '@/features/rooms/types';
import { useNetworkStatus } from '@/utils';

import {
  enqueuePendingVote,
  flushPendingVotes,
  getPendingVotesForRoom,
  loadPendingVotes,
  makeClientVoteId,
} from './offlineQueue';
import { useVotingStore } from './store';
import type { VoteSubmissionOutcome } from './types';

export function useVoteSync(roomId: string | null) {
  const uid = useAuthStore((state) => state.user?.uid ?? null);
  const network = useNetworkStatus();
  const isOnline = network.isConnected !== false;
  const flushingRef = useRef(false);

  const pendingVotes = useVotingStore((state) => state.pendingVotes);
  const hydrated = useVotingStore((state) => state.hydrated);
  const syncStatus = useVotingStore((state) => state.syncStatus);
  const lastError = useVotingStore((state) => state.lastError);
  const droppedNotices = useVotingStore((state) => state.droppedNotices);
  const celebratedMatch = useVotingStore((state) => state.celebratedMatch);

  const setPendingVotes = useVotingStore((state) => state.setPendingVotes);
  const setHydrated = useVotingStore((state) => state.setHydrated);
  const setSyncStatus = useVotingStore((state) => state.setSyncStatus);
  const setLastError = useVotingStore((state) => state.setLastError);
  const addDroppedNotices = useVotingStore((state) => state.addDroppedNotices);
  const clearDroppedNotices = useVotingStore((state) => state.clearDroppedNotices);
  const setCelebratedMatch = useVotingStore((state) => state.setCelebratedMatch);

  // Hydrate persisted offline votes once on mount.
  useEffect(() => {
    if (hydrated) return;
    void loadPendingVotes().then((votes) => {
      setPendingVotes(votes);
      setHydrated(true);
    });
  }, [hydrated, setHydrated, setPendingVotes]);

  const flushNow = useCallback(async () => {
    if (!uid || flushingRef.current) {
      return;
    }
    if (!isOnline) {
      setSyncStatus('offline');
      return;
    }

    flushingRef.current = true;
    setSyncStatus('syncing');
    setLastError(null);

    try {
      const result = await flushPendingVotes({
        uid,
        isOnline: true,
        submit: submitVoteCallable,
      });

      setPendingVotes(result.remaining);
      if (result.dropped.length > 0) {
        addDroppedNotices(result.dropped);
      }
      if (result.latestMatch) {
        setCelebratedMatch(result.latestMatch);
      }
      if (result.lastError) {
        setLastError(result.lastError);
        setSyncStatus('error');
      } else {
        setSyncStatus('idle');
      }
    } finally {
      flushingRef.current = false;
    }
  }, [
    addDroppedNotices,
    isOnline,
    setCelebratedMatch,
    setLastError,
    setPendingVotes,
    setSyncStatus,
    uid,
  ]);

  // Automatically flush queued votes when connectivity returns.
  const myPendingCount = uid ? pendingVotes.filter((entry) => entry.uid === uid).length : 0;
  useEffect(() => {
    if (!uid || !hydrated) return;

    if (!isOnline) {
      setSyncStatus('offline');
      return;
    }

    if (myPendingCount > 0 && !flushingRef.current) {
      void flushNow();
    } else if (syncStatus === 'offline') {
      setSyncStatus('idle');
    }
  }, [flushNow, hydrated, isOnline, myPendingCount, setSyncStatus, syncStatus, uid]);

  const submitVote = useCallback(
    async (params: {
      roomId: string;
      movieId: number;
      decision: VoteDecision;
    }): Promise<VoteSubmissionOutcome> => {
      if (!uid) {
        return { status: 'dropped', error: 'Please sign in before voting.' };
      }

      const clientVoteId = makeClientVoteId(uid, params.movieId);

      if (!isOnline) {
        const nextQueue = await enqueuePendingVote({
          roomId: params.roomId,
          uid,
          movieId: params.movieId,
          decision: params.decision,
          clientVoteId,
          lastError: 'Queued while offline.',
        });
        setPendingVotes(nextQueue);
        setSyncStatus('offline');
        return { status: 'queued' };
      }

      try {
        const response = await submitVoteCallable({
          roomId: params.roomId,
          movieId: params.movieId,
          decision: params.decision,
          clientVoteId,
        });
        setLastError(null);
        if (response.matchCreated && response.match) {
          setCelebratedMatch(response.match);
        }
        return { status: 'synced', response };
      } catch (error) {
        const message = getRoomErrorMessage(error);
        if (isTerminalVoteError(error)) {
          setLastError(message);
          return { status: 'dropped', error: message };
        }

        // Transient failure -> persist into offline queue for safe retry.
        const nextQueue = await enqueuePendingVote({
          roomId: params.roomId,
          uid,
          movieId: params.movieId,
          decision: params.decision,
          clientVoteId,
          lastError: message,
        });
        setPendingVotes(nextQueue);
        setLastError(message);
        setSyncStatus('error');
        return { status: 'queued', error: message };
      }
    },
    [isOnline, setCelebratedMatch, setLastError, setPendingVotes, setSyncStatus, uid],
  );

  const roomPendingVotes = getPendingVotesForRoom(pendingVotes, roomId, uid);

  return {
    submitVote,
    flushNow,
    roomPendingVotes,
    pendingCount: roomPendingVotes.length,
    syncStatus,
    lastError,
    droppedNotices,
    clearDroppedNotices,
    celebratedMatch,
    dismissCelebratedMatch: () => setCelebratedMatch(null),
    isOnline,
  };
}
