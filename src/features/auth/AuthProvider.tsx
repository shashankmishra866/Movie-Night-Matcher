import { useEffect, type ReactNode } from 'react';

import { getAuthErrorMessage } from './errors';
import { subscribeToAuthState } from './service';
import { useAuthStore } from './store';

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const setUser = useAuthStore((state) => state.setUser);
  const setError = useAuthStore((state) => state.setError);
  const setStatus = useAuthStore((state) => state.setStatus);

  useEffect(() => {
    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeToAuthState((user) => {
        setUser(user);
      });
    } catch (error) {
      setError(getAuthErrorMessage(error));
      setStatus('unauthenticated');
    }

    return () => {
      unsubscribe?.();
    };
  }, [setError, setStatus, setUser]);

  return children;
}
