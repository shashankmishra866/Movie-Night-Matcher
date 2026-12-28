import { Platform } from 'react-native';

import { getPublicFirebaseEnv } from '@/types/env';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export interface FirebaseEmulatorConfig {
  enabled: boolean;
  host: string;
  authPort: number;
  firestorePort: number;
  functionsPort: number;
}

function resolveEmulatorHost(rawHost: string, platformOS: string): string {
  if (platformOS === 'android' && (rawHost === 'localhost' || rawHost === '127.0.0.1')) {
    return '10.0.2.2';
  }
  return rawHost;
}

export function getFirebaseSettings(): {
  clientConfig: FirebaseClientConfig;
  emulatorConfig: FirebaseEmulatorConfig;
} {
  const env = getPublicFirebaseEnv();

  return {
    clientConfig: {
      apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY,
      authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
      storageBucket: env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
      messagingSenderId: env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: env.EXPO_PUBLIC_FIREBASE_APP_ID,
    },
    emulatorConfig: {
      enabled: env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS,
      host: resolveEmulatorHost(env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST, Platform.OS),
      authPort: env.EXPO_PUBLIC_FIREBASE_AUTH_PORT,
      firestorePort: env.EXPO_PUBLIC_FIREBASE_FIRESTORE_PORT,
      functionsPort: env.EXPO_PUBLIC_FIREBASE_FUNCTIONS_PORT,
    },
  };
}

export { resolveEmulatorHost };
