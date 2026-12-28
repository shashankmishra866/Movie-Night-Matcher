import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

let cachedDb: Firestore | null = null;

/**
 * Returns the singleton Firebase Admin Firestore instance.
 * Initializes the Admin app lazily and idempotently so unit tests that import
 * pure helpers never trigger network or credential initialization.
 */
export function getAdminDb(): Firestore {
  if (cachedDb) {
    return cachedDb;
  }
  if (getApps().length === 0) {
    initializeApp();
  }
  cachedDb = getFirestore();
  return cachedDb;
}
