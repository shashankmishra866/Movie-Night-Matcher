import { httpsCallable } from 'firebase/functions';

import { getFirebaseAuth, getFirebaseFunctions } from '@/lib/firebase';
import { getPublicFirebaseEnv } from '@/types/env';

const REQUEST_TIMEOUT_MS = 20_000;

export class BackendApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number = 0) {
    super(message);
    this.name = 'BackendApiError';
    this.code = code;
    this.status = status;
  }
}

export interface BackendApiDeps {
  getEnv?: typeof getPublicFirebaseEnv;
  getAuth?: typeof getFirebaseAuth;
  getFunctions?: typeof getFirebaseFunctions;
  callableFactory?: typeof httpsCallable;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

function isLocalhostUrl(url: string): boolean {
  try {
    const hostname = new URL(url).hostname.toLowerCase();
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '10.0.2.2';
  } catch {
    return false;
  }
}

async function parseErrorResponse(response: Response): Promise<{ code: string; message: string }> {
  try {
    const json = (await response.json()) as {
      error?: { code?: unknown; message?: unknown };
    };
    const code =
      typeof json?.error?.code === 'string' && json.error.code.length > 0
        ? json.error.code
        : mapStatusToErrorCode(response.status);
    const message =
      typeof json?.error?.message === 'string' && json.error.message.length > 0
        ? json.error.message
        : `Request failed with status ${response.status}.`;
    return { code, message };
  } catch {
    return {
      code: mapStatusToErrorCode(response.status),
      message: `Request failed with status ${response.status}.`,
    };
  }
}

function mapStatusToErrorCode(status: number): string {
  if (status === 400 || status === 413) return 'invalid-argument';
  if (status === 401) return 'unauthenticated';
  if (status === 403) return 'permission-denied';
  if (status === 404) return 'not-found';
  if (status === 409) return 'aborted';
  if (status === 429) return 'resource-exhausted';
  if (status === 503) return 'unavailable';
  if (status === 504) return 'deadline-exceeded';
  return 'internal';
}

async function executeHttpPost({
  url,
  token,
  payload,
  fetchImpl,
  timeoutMs,
}: {
  url: string;
  token: string;
  payload: unknown;
  fetchImpl: typeof fetch;
  timeoutMs: number;
}): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    // Call `fetchImpl` as a standalone function so browser `window.fetch`
    // does not throw `TypeError: Illegal invocation` due to `this === options`.
    return await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload ?? {}),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new BackendApiError('deadline-exceeded', 'The request timed out. Please retry.', 0);
    }
    throw new BackendApiError(
      'unavailable',
      'Unable to reach the backend service. Check your internet connection and try again.',
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Shared transport client for all 17 backend endpoints.
 * - Emulator mode (`EXPO_PUBLIC_USE_FIREBASE_EMULATORS=true`): uses Firebase `httpsCallable`.
 * - Production mode (`EXPO_PUBLIC_API_BASE_URL` set): sends authenticated `POST /api/<endpoint>`
 *   requests with a Firebase ID token and transparently refreshes once on `401`.
 */
export async function callBackendApi<TInput, TOutput>(
  endpoint: string,
  payload: TInput,
  deps: BackendApiDeps = {},
): Promise<TOutput> {
  const env = (deps.getEnv ?? getPublicFirebaseEnv)();

  if (env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS) {
    const fnInstance = (deps.getFunctions ?? getFirebaseFunctions)();
    const createCallable = deps.callableFactory ?? httpsCallable;
    const callable = createCallable<TInput, TOutput>(fnInstance, endpoint);
    const response = await callable(payload);
    return response.data;
  }

  const baseUrl = env.EXPO_PUBLIC_API_BASE_URL;
  if (!baseUrl) {
    throw new BackendApiError(
      'failed-precondition',
      'Backend API URL is not configured. Set EXPO_PUBLIC_API_BASE_URL for production builds.',
      0,
    );
  }

  if (typeof __DEV__ !== 'undefined' && !__DEV__ && isLocalhostUrl(baseUrl)) {
    throw new BackendApiError(
      'failed-precondition',
      'Production builds cannot use a localhost backend URL.',
      0,
    );
  }

  const auth = (deps.getAuth ?? getFirebaseAuth)();
  const user = auth.currentUser;
  if (!user) {
    throw new BackendApiError('unauthenticated', 'Please sign in to continue.', 401);
  }

  const fetchImpl = deps.fetchImpl ?? fetch;
  const timeoutMs = deps.timeoutMs ?? REQUEST_TIMEOUT_MS;
  const url = `${baseUrl}/api/${endpoint}`;

  let idToken = await user.getIdToken();
  let response = await executeHttpPost({ url, token: idToken, payload, fetchImpl, timeoutMs });

  // Handle expired-token races transparently with one forced refresh retry.
  if (response.status === 401) {
    idToken = await user.getIdToken(true);
    response = await executeHttpPost({ url, token: idToken, payload, fetchImpl, timeoutMs });
  }

  if (!response.ok) {
    const err = await parseErrorResponse(response);
    throw new BackendApiError(err.code, err.message, response.status);
  }

  const body = (await response.json()) as { data?: TOutput };
  if (!body || !('data' in body)) {
    throw new BackendApiError('internal', 'Received an invalid response from the server.', 200);
  }
  return body.data as TOutput;
}
