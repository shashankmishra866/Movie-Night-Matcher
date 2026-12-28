import { create } from 'zustand';

interface RoomsStoreState {
  activeRoomId: string | null;
  pendingInviteCode: string | null;
  setActiveRoomId: (roomId: string | null) => void;
  setPendingInviteCode: (code: string | null) => void;
  clearPendingInviteCode: () => void;
}

export const useRoomsStore = create<RoomsStoreState>((set) => ({
  activeRoomId: null,
  pendingInviteCode: null,
  setActiveRoomId: (activeRoomId) => set({ activeRoomId }),
  setPendingInviteCode: (pendingInviteCode) => set({ pendingInviteCode }),
  clearPendingInviteCode: () => set({ pendingInviteCode: null }),
}));
