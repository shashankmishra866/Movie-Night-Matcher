import { describe, expect, it, jest } from '@jest/globals';

import { BackendApiError, callBackendApi } from '@/lib/api/client';
import type { PublicFirebaseEnv } from '@/types/env';

jest.mock('@/lib/firebase', () => ({
  getFirebaseAuth: jest.fn(),
  getFirebaseFunctions: jest.fn(),
}));

function makeEnv(overrides: Partial<PublicFirebaseEnv> = {}): PublicFirebaseEnv {
  return {
    EXPO_PUBLIC_FIREBASE_API_KEY: 'key',
    EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN: 'movie-night.firebaseapp.com',
    EXPO_PUBLIC_FIREBASE_PROJECT_ID: 'movie-night',
    EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET: 'movie-night.appspot.com',
    EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: '123456',
    EXPO_PUBLIC_FIREBASE_APP_ID: '1:123:web:abc',
    EXPO_PUBLIC_USE_FIREBASE_EMULATORS: false,
    EXPO_PUBLIC_FIREBASE_EMULATOR_HOST: 'localhost',
    EXPO_PUBLIC_API_BASE_URL: 'https://movie-night-api.vercel.app',
    EXPO_PUBLIC_FIREBASE_AUTH_PORT: 9099,
    EXPO_PUBLIC_FIREBASE_FIRESTORE_PORT: 8080,
    EXPO_PUBLIC_FIREBASE_FUNCTIONS_PORT: 5001,
    ...overrides,
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe('callBackendApi shared transport client', () => {
  it('routes through Firebase httpsCallable in emulator mode', async () => {
    const invoke = jest.fn(async (_data: unknown) => ({ data: { ok: true } }));
    const callableFactory = jest.fn((_fn: unknown, _name: string) => invoke);

    const result = await callBackendApi<{ page: number }, { ok: boolean }>(
      'tmdbGetTrendingMovies',
      { page: 1 },
      {
        getEnv: () => makeEnv({ EXPO_PUBLIC_USE_FIREBASE_EMULATORS: true }),
        getFunctions: () => ({}) as never,
        callableFactory: callableFactory as never,
      },
    );

    expect(callableFactory).toHaveBeenCalledWith(expect.anything(), 'tmdbGetTrendingMovies');
    expect(invoke).toHaveBeenCalledWith({ page: 1 });
    expect(result).toEqual({ ok: true });
  });

  it('sends authenticated POST with Firebase ID token in production HTTP mode', async () => {
    const getIdToken = jest.fn(async () => 'id-token-abc');
    const fetchMock = jest.fn(async (_url: string, _init?: RequestInit) =>
      jsonResponse(200, { data: { genres: [] } }),
    );

    const result = await callBackendApi<Record<string, never>, { genres: unknown[] }>(
      'tmdbGetGenres',
      {},
      {
        getEnv: () => makeEnv(),
        getAuth: () => ({ currentUser: { getIdToken } }) as never,
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
    );

    expect(getIdToken).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://movie-night-api.vercel.app/api/tmdbGetGenres',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer id-token-abc',
          'Content-Type': 'application/json',
        }),
      }),
    );
    expect(result).toEqual({ genres: [] });
  });

  it('refreshes the Firebase ID token once on 401 and succeeds', async () => {
    const getIdToken = jest.fn(async (forceRefresh?: boolean) =>
      forceRefresh ? 'fresh-token' : 'stale-token',
    );
    const fetchMock = jest
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(
        jsonResponse(401, { error: { code: 'unauthenticated', message: 'Expired' } }),
      )
      .mockResolvedValueOnce(jsonResponse(200, { data: { roomId: 'r1' } }));

    const result = await callBackendApi<{ code: string }, { roomId: string }>(
      'joinRoomByCode',
      { code: 'K7M4PX' },
      {
        getEnv: () => makeEnv(),
        getAuth: () => ({ currentUser: { getIdToken } }) as never,
        fetchImpl: fetchMock as unknown as typeof fetch,
      },
    );

    expect(getIdToken).toHaveBeenNthCalledWith(1);
    expect(getIdToken).toHaveBeenNthCalledWith(2, true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ roomId: 'r1' });
  });

  it('rejects signed-out users and missing EXPO_PUBLIC_API_BASE_URL cleanly', async () => {
    await expect(
      callBackendApi(
        'tmdbGetGenres',
        {},
        {
          getEnv: () => makeEnv({ EXPO_PUBLIC_API_BASE_URL: undefined }),
          getAuth: () => ({ currentUser: null }) as never,
        },
      ),
    ).rejects.toMatchObject({ code: 'failed-precondition' });

    await expect(
      callBackendApi(
        'tmdbGetGenres',
        {},
        {
          getEnv: () => makeEnv(),
          getAuth: () => ({ currentUser: null }) as never,
        },
      ),
    ).rejects.toMatchObject({ code: 'unauthenticated', status: 401 });
  });

  it('maps backend error envelopes and network failures to BackendApiError codes', async () => {
    const getIdToken = jest.fn(async () => 'token-1');

    const rateLimitedFetch = jest
      .fn<() => Promise<Response>>()
      .mockResolvedValueOnce(
        jsonResponse(429, { error: { code: 'resource-exhausted', message: 'Slow down' } }),
      );
    await expect(
      callBackendApi(
        'castVote',
        {},
        {
          getEnv: () => makeEnv(),
          getAuth: () => ({ currentUser: { getIdToken } }) as never,
          fetchImpl: rateLimitedFetch as unknown as typeof fetch,
        },
      ),
    ).rejects.toThrow(BackendApiError);

    const offlineFetch = jest
      .fn<() => Promise<Response>>()
      .mockRejectedValueOnce(new TypeError('offline'));
    await expect(
      callBackendApi(
        'castVote',
        {},
        {
          getEnv: () => makeEnv(),
          getAuth: () => ({ currentUser: { getIdToken } }) as never,
          fetchImpl: offlineFetch as unknown as typeof fetch,
        },
      ),
    ).rejects.toMatchObject({ code: 'unavailable' });
  });

  it('invokes fetchImpl without binding this to options (prevents browser Illegal invocation)', async () => {
    const getIdToken = jest.fn(async () => 'token-strict');
    let observedThis: unknown = Symbol('unset');

    const strictBrowserFetch = async function (
      this: unknown,
      _input: URL | RequestInfo,
      _init?: RequestInit,
    ): Promise<Response> {
      observedThis = this;
      if (this !== undefined && this !== globalThis) {
        throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
      }
      return jsonResponse(200, { data: { genres: [{ id: 28, name: 'Action' }] } });
    };

    const result = await callBackendApi<
      Record<string, never>,
      { genres: { id: number; name: string }[] }
    >(
      'tmdbGetGenres',
      {},
      {
        getEnv: () => makeEnv(),
        getAuth: () => ({ currentUser: { getIdToken } }) as never,
        fetchImpl: strictBrowserFetch as unknown as typeof fetch,
      },
    );

    expect(observedThis === undefined || observedThis === globalThis).toBe(true);
    expect(result).toEqual({ genres: [{ id: 28, name: 'Action' }] });
  });

  it('maps AbortError timeouts to deadline-exceeded', async () => {
    const getIdToken = jest.fn(async () => 'token-timeout');
    const abortError = new Error('The operation was aborted.');
    abortError.name = 'AbortError';
    const abortedFetch = jest.fn<() => Promise<Response>>().mockRejectedValueOnce(abortError);

    await expect(
      callBackendApi(
        'tmdbGetGenres',
        {},
        {
          getEnv: () => makeEnv(),
          getAuth: () => ({ currentUser: { getIdToken } }) as never,
          fetchImpl: abortedFetch as unknown as typeof fetch,
        },
      ),
    ).rejects.toMatchObject({ code: 'deadline-exceeded', status: 0 });
  });
});
