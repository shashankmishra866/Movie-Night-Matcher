import type { FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';

/**
 * Web/default Auth initializer using browser persistence.
 */
export function createFirebaseAuth(app: FirebaseApp): Auth {
  return getAuth(app);
}
