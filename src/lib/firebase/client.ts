import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';

import { createFirebaseAuth } from './auth-persistence';
import { getFirebaseSettings, type FirebaseEmulatorConfig } from './config';

interface FirebaseInstances {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  functions: Functions;
  emulators: FirebaseEmulatorConfig;
}

const globalForFirebase = globalThis as typeof globalThis & {
  __movieNightMatcherEmulatorsConnected?: boolean;
};

let cachedInstances: FirebaseInstances | null = null;

function connectEmulatorsOnce(
  auth: Auth,
  db: Firestore,
  functions: Functions,
  emulators: FirebaseEmulatorConfig,
): void {
  if (!emulators.enabled || globalForFirebase.__movieNightMatcherEmulatorsConnected) {
    return;
  }

  connectAuthEmulator(auth, `http://${emulators.host}:${emulators.authPort}`, {
    disableWarnings: true,
  });
  connectFirestoreEmulator(db, emulators.host, emulators.firestorePort);
  connectFunctionsEmulator(functions, emulators.host, emulators.functionsPort);

  globalForFirebase.__movieNightMatcherEmulatorsConnected = true;
}

export function getFirebaseInstances(): FirebaseInstances {
  if (cachedInstances) {
    return cachedInstances;
  }

  const { clientConfig, emulatorConfig } = getFirebaseSettings();
  const app = getApps().length > 0 ? getApp() : initializeApp(clientConfig);
  const auth = createFirebaseAuth(app);
  const db = getFirestore(app);
  const functions = getFunctions(app);

  connectEmulatorsOnce(auth, db, functions, emulatorConfig);

  cachedInstances = { app, auth, db, functions, emulators: emulatorConfig };
  return cachedInstances;
}

export function getFirebaseAuth(): Auth {
  return getFirebaseInstances().auth;
}

export function getFirebaseDb(): Firestore {
  return getFirebaseInstances().db;
}

export function getFirebaseFunctions(): Functions {
  return getFirebaseInstances().functions;
}
