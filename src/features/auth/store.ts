import type { User } from 'firebase/auth';
import { create } from 'zustand';

export type AuthStatus = 'initializing' | 'authenticated' | 'unauthenticated';

export interface AuthUserSnapshot {
  uid: string;
  email: string | null;
  displayName: string | null;
  isAnonymous: boolean;
  emailVerified: boolean;
  providerIds: string[];
}

export function toAuthUserSnapshot(user: User): AuthUserSnapshot {
  return {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    isAnonymous: user.isAnonymous,
    emailVerified: user.emailVerified,
    providerIds: user.providerData.map((provider) => provider.providerId),
  };
}

interface AuthStoreState {
  user: AuthUserSnapshot | null;
  status: AuthStatus;
  error: string | null;
  setUser: (user: AuthUserSnapshot | null) => void;
  setStatus: (status: AuthStatus) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useAuthStore = create<AuthStoreState>((set) => ({
  user: null,
  status: 'initializing',
  error: null,
  setUser: (user) =>
    set({
      user,
      status: user ? 'authenticated' : 'unauthenticated',
      error: null,
    }),
  setStatus: (status) => set({ status }),
  setError: (error) => set({ error }),
  reset: () =>
    set({
      user: null,
      status: 'unauthenticated',
      error: null,
    }),
}));
