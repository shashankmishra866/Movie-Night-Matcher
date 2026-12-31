import { cert, deleteApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

let cachedApp: App | null = null;
let cachedDb: Firestore | null = null;
let cachedAuth: Auth | null = null;

export interface ServiceAccountEnv {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

/**
 * Resolves explicit service-account credentials for non-GCP serverless hosts
 * (such as Vercel Node.js). Returns null when none are set so local emulators
 * and GCP environments continue using default initialization.
 */
export function resolveServiceAccountEnv(
  env: NodeJS.ProcessEnv = process.env,
): ServiceAccountEnv | null {
  const projectId = env.FIREBASE_PROJECT_ID?.trim() ?? '';
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim() ?? '';
  const rawPrivateKey = env.FIREBASE_PRIVATE_KEY?.trim() ?? '';

  const providedCount = [projectId, clientEmail, rawPrivateKey].filter(Boolean).length;
  if (providedCount === 0) {
    return null;
  }

  if (providedCount < 3) {
    throw new Error(
      'Incomplete Firebase Admin credentials. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY together.',
    );
  }

  return {
    projectId,
    clientEmail,
    privateKey: rawPrivateKey.replace(/\\n/g, '\n'),
  };
}

/**
 * Returns the singleton Firebase Admin App instance.
 * Safe across serverless warm invocations and local emulator restarts.
 */
export function getAdminApp(): App {
  if (cachedApp) {
    return cachedApp;
  }

  const existing = getApps();
  if (existing.length > 0 && existing[0]) {
    cachedApp = existing[0];
    return cachedApp;
  }

  const serviceAccount = resolveServiceAccountEnv();
  if (serviceAccount) {
    cachedApp = initializeApp({
      credential: cert(serviceAccount),
      projectId: serviceAccount.projectId,
    });
  } else {
    cachedApp = initializeApp();
  }

  return cachedApp;
}

/**
 * Returns the singleton Firebase Admin Firestore instance.
 * Initialized lazily so unit tests importing pure helpers never touch network/creds.
 */
export function getAdminDb(): Firestore {
  if (cachedDb) {
    return cachedDb;
  }
  cachedDb = getFirestore(getAdminApp());
  return cachedDb;
}

/**
 * Returns the singleton Firebase Admin Auth instance for ID-token verification.
 */
export function getAdminAuth(): Auth {
  if (cachedAuth) {
    return cachedAuth;
  }
  cachedAuth = getAuth(getAdminApp());
  return cachedAuth;
}

export async function resetAdminForTests(): Promise<void> {
  if (cachedApp) {
    await deleteApp(cachedApp);
  }
  cachedApp = null;
  cachedDb = null;
  cachedAuth = null;
}
