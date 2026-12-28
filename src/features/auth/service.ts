import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type Unsubscribe,
} from 'firebase/auth';

import { getFirebaseAuth } from '@/lib/firebase';

import { toAuthUserSnapshot, useAuthStore, type AuthUserSnapshot } from './store';

export function subscribeToAuthState(
  callback: (user: AuthUserSnapshot | null) => void,
): Unsubscribe {
  const auth = getFirebaseAuth();
  return onAuthStateChanged(auth, (firebaseUser) => {
    callback(firebaseUser ? toAuthUserSnapshot(firebaseUser) : null);
  });
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUserSnapshot> {
  const auth = getFirebaseAuth();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const snapshot = toAuthUserSnapshot(credential.user);
  useAuthStore.getState().setUser(snapshot);
  return snapshot;
}

export async function signUpWithEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<AuthUserSnapshot> {
  const auth = getFirebaseAuth();
  const trimmedName = displayName.trim();
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);

  if (trimmedName.length > 0) {
    await updateProfile(credential.user, { displayName: trimmedName });
  }

  const snapshot: AuthUserSnapshot = {
    ...toAuthUserSnapshot(credential.user),
    displayName: trimmedName.length > 0 ? trimmedName : credential.user.displayName,
  };
  useAuthStore.getState().setUser(snapshot);
  return snapshot;
}

export async function continueAsGuest(displayName?: string): Promise<AuthUserSnapshot> {
  const auth = getFirebaseAuth();
  const trimmedName = displayName?.trim();
  const credential = await signInAnonymously(auth);

  if (trimmedName && trimmedName.length > 0) {
    await updateProfile(credential.user, { displayName: trimmedName });
  }

  const snapshot: AuthUserSnapshot = {
    ...toAuthUserSnapshot(credential.user),
    displayName: trimmedName && trimmedName.length > 0 ? trimmedName : credential.user.displayName,
  };
  useAuthStore.getState().setUser(snapshot);
  return snapshot;
}

/**
 * Links an active anonymous guest account to Email/Password credentials using
 * `linkWithCredential`, preserving the exact same Firebase UID and user data.
 */
export async function linkGuestToEmail(
  displayName: string,
  email: string,
  password: string,
): Promise<AuthUserSnapshot> {
  const auth = getFirebaseAuth();
  const currentUser = auth.currentUser;

  if (!currentUser) {
    throw new Error('No active session found. Please sign in as a guest first.');
  }
  if (!currentUser.isAnonymous) {
    throw new Error('This account is already linked to permanent credentials.');
  }

  const trimmedEmail = email.trim();
  const trimmedName = displayName.trim();
  const emailCredential = EmailAuthProvider.credential(trimmedEmail, password);
  const linked = await linkWithCredential(currentUser, emailCredential);

  if (trimmedName.length > 0) {
    await updateProfile(linked.user, { displayName: trimmedName });
  }

  const baseSnapshot = toAuthUserSnapshot(linked.user);
  const snapshot: AuthUserSnapshot = {
    ...baseSnapshot,
    isAnonymous: false,
    email: baseSnapshot.email ?? trimmedEmail,
    displayName: trimmedName.length > 0 ? trimmedName : baseSnapshot.displayName,
  };

  useAuthStore.getState().setUser(snapshot);
  return snapshot;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  await signOut(auth);
  useAuthStore.getState().reset();
}
