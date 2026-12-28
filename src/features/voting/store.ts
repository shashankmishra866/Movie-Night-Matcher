import { create } from 'zustand';

import type { RoomMatch } from '@/features/rooms/types';

import type { DroppedVoteNotice, PendingVote, VoteSyncStatus } from './types';

interface VotingStoreState {
  pendingVotes: PendingVote[];
  hydrated: boolean;
  syncStatus: VoteSyncStatus;
  lastError: string | null;
  droppedNotices: DroppedVoteNotice[];
  celebratedMatch: RoomMatch | null;
  setPendingVotes: (votes: PendingVote[]) => void;
  setHydrated: (hydrated: boolean) => void;
  setSyncStatus: (status: VoteSyncStatus) => void;
  setLastError: (error: string | null) => void;
  addDroppedNotices: (notices: DroppedVoteNotice[]) => void;
  clearDroppedNotices: () => void;
  setCelebratedMatch: (match: RoomMatch | null) => void;
}

export const useVotingStore = create<VotingStoreState>((set) => ({
  pendingVotes: [],
  hydrated: false,
  syncStatus: 'idle',
  lastError: null,
  droppedNotices: [],
  celebratedMatch: null,
  setPendingVotes: (pendingVotes) => set({ pendingVotes }),
  setHydrated: (hydrated) => set({ hydrated }),
  setSyncStatus: (syncStatus) => set({ syncStatus }),
  setLastError: (lastError) => set({ lastError }),
  addDroppedNotices: (notices) =>
    set((state) => ({
      droppedNotices:
        notices.length > 0 ? [...state.droppedNotices, ...notices] : state.droppedNotices,
    })),
  clearDroppedNotices: () => set({ droppedNotices: [] }),
  setCelebratedMatch: (celebratedMatch) => set({ celebratedMatch }),
}));
