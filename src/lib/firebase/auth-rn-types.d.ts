import 'firebase/auth';

declare module 'firebase/auth' {
  interface ReactNativeAsyncStorageLike {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }

  /**
   * Present at runtime in `@firebase/auth` React Native bundle (`dist/rn/index.js`),
   * and typed in `dist/rn/index.rn.d.ts`, but omitted from the default `firebase/auth`
   * TypeScript entry (`dist/auth/index.d.ts`) in firebase@13.5.1.
   */
  export function getReactNativePersistence(storage: ReactNativeAsyncStorageLike): Persistence;
}
