import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  EmailAuthProvider,
  linkWithCredential,
  signInAnonymously,
  signOut,
  updateProfile,
  type AuthCredential,
  type User,
} from 'firebase/auth';

import { continueAsGuest, linkGuestToEmail, signOutUser } from '@/features/auth/service';
import { useAuthStore } from '@/features/auth/store';
import { getFirebaseAuth } from '@/lib/firebase';

jest.mock('@/lib/firebase', () => ({
  getFirebaseAuth: jest.fn(),
}));

jest.mock('firebase/auth', () => ({
  EmailAuthProvider: {
    credential: jest.fn(),
  },
  createUserWithEmailAndPassword: jest.fn(),
  linkWithCredential: jest.fn(),
  onAuthStateChanged: jest.fn(),
  sendPasswordResetEmail: jest.fn(),
  signInAnonymously: jest.fn(),
  signInWithEmailAndPassword: jest.fn(),
  signOut: jest.fn(),
  updateProfile: jest.fn(),
}));

const mockedGetFirebaseAuth = jest.mocked(getFirebaseAuth);
const mockedSignInAnonymously = jest.mocked(signInAnonymously);
const mockedEmailCredential = jest.mocked(EmailAuthProvider.credential);
const mockedLinkWithCredential = jest.mocked(linkWithCredential);
const mockedUpdateProfile = jest.mocked(updateProfile);
const mockedSignOut = jest.mocked(signOut);

describe('auth service', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, status: 'unauthenticated', error: null });
  });

  it('signs in anonymously as guest and sets display name', async () => {
    const mockUser = {
      uid: 'anon-uid-42',
      email: null,
      displayName: null,
      isAnonymous: true,
      emailVerified: false,
      providerData: [],
    } as unknown as User;
    mockedGetFirebaseAuth.mockReturnValue({ currentUser: mockUser } as never);
    mockedSignInAnonymously.mockResolvedValue({ user: mockUser } as never);
    mockedUpdateProfile.mockResolvedValue(undefined);

    const snapshot = await continueAsGuest('  Movie Guest  ');

    expect(mockedSignInAnonymously).toHaveBeenCalledTimes(1);
    expect(mockedUpdateProfile).toHaveBeenCalledWith(mockUser, { displayName: 'Movie Guest' });
    expect(snapshot.uid).toBe('anon-uid-42');
    expect(snapshot.isAnonymous).toBe(true);
    expect(snapshot.displayName).toBe('Movie Guest');
    expect(useAuthStore.getState().user).toEqual(snapshot);
  });

  it('links an anonymous guest account to email/password preserving the exact UID', async () => {
    const guestUser = {
      uid: 'anon-uid-99',
      email: null,
      displayName: 'Movie Guest',
      isAnonymous: true,
      emailVerified: false,
      providerData: [],
    } as unknown as User;
    const linkedUser = {
      uid: 'anon-uid-99',
      email: 'sam@example.com',
      displayName: 'Movie Guest',
      isAnonymous: false,
      emailVerified: false,
      providerData: [{ providerId: 'password' }],
    } as unknown as User;
    const mockCred = { providerId: 'password' } as unknown as AuthCredential;

    mockedGetFirebaseAuth.mockReturnValue({ currentUser: guestUser } as never);
    mockedEmailCredential.mockReturnValue(mockCred as never);
    mockedLinkWithCredential.mockResolvedValue({ user: linkedUser } as never);
    mockedUpdateProfile.mockResolvedValue(undefined);

    const result = await linkGuestToEmail('Sam Lee', '  sam@example.com  ', 'password123');

    expect(mockedEmailCredential).toHaveBeenCalledWith('sam@example.com', 'password123');
    expect(mockedLinkWithCredential).toHaveBeenCalledWith(guestUser, mockCred);
    expect(mockedUpdateProfile).toHaveBeenCalledWith(linkedUser, { displayName: 'Sam Lee' });
    expect(result.uid).toBe('anon-uid-99');
    expect(result.isAnonymous).toBe(false);
    expect(result.email).toBe('sam@example.com');
    expect(result.displayName).toBe('Sam Lee');
    expect(useAuthStore.getState().user?.uid).toBe('anon-uid-99');
    expect(useAuthStore.getState().user?.isAnonymous).toBe(false);
  });

  it('rejects guest linking when current user is already permanent', async () => {
    mockedGetFirebaseAuth.mockReturnValue({
      currentUser: { uid: 'perm-1', isAnonymous: false },
    } as never);

    await expect(linkGuestToEmail('Sam', 'sam@example.com', 'password123')).rejects.toThrow(
      'already linked',
    );
    expect(mockedLinkWithCredential).not.toHaveBeenCalled();
  });

  it('signs out and resets auth store', async () => {
    useAuthStore.getState().setUser({
      uid: 'u1',
      email: 'a@b.com',
      displayName: 'A',
      isAnonymous: false,
      emailVerified: false,
      providerIds: ['password'],
    });
    mockedGetFirebaseAuth.mockReturnValue({} as never);
    mockedSignOut.mockResolvedValue(undefined);

    await signOutUser();

    expect(mockedSignOut).toHaveBeenCalledTimes(1);
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().user).toBeNull();
  });
});
