import { beforeEach, describe, expect, it } from '@jest/globals';

import { useAuthStore, type AuthUserSnapshot } from '@/features/auth/store';

const guestUser: AuthUserSnapshot = {
  uid: 'guest-uid-123',
  email: null,
  displayName: 'Movie Guest',
  isAnonymous: true,
  emailVerified: false,
  providerIds: [],
};

const linkedUser: AuthUserSnapshot = {
  uid: 'guest-uid-123',
  email: 'linked@example.com',
  displayName: 'Alex Rivera',
  isAnonymous: false,
  emailVerified: false,
  providerIds: ['password'],
};

describe('useAuthStore', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      status: 'initializing',
      error: null,
    });
  });

  it('starts in initializing state', () => {
    const state = useAuthStore.getState();
    expect(state.status).toBe('initializing');
    expect(state.user).toBeNull();
  });

  it('transitions to authenticated when user is set and clears error', () => {
    useAuthStore.getState().setError('Previous error');
    useAuthStore.getState().setUser(guestUser);

    const state = useAuthStore.getState();
    expect(state.status).toBe('authenticated');
    expect(state.user).toEqual(guestUser);
    expect(state.error).toBeNull();
  });

  it('preserves uid when guest upgrades to linked email account', () => {
    useAuthStore.getState().setUser(guestUser);
    const initialUid = useAuthStore.getState().user?.uid;

    useAuthStore.getState().setUser(linkedUser);
    const upgraded = useAuthStore.getState().user;

    expect(upgraded?.uid).toBe(initialUid);
    expect(upgraded?.isAnonymous).toBe(false);
    expect(upgraded?.email).toBe('linked@example.com');
  });

  it('transitions to unauthenticated on reset', () => {
    useAuthStore.getState().setUser(linkedUser);
    useAuthStore.getState().reset();

    const state = useAuthStore.getState();
    expect(state.status).toBe('unauthenticated');
    expect(state.user).toBeNull();
    expect(state.error).toBeNull();
  });
});
