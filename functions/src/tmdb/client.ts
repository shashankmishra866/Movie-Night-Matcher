import { HttpsError } from 'firebase-functions/v2/https';

import { TMDB_BASE_URL, TMDB_DEFAULT_LANGUAGE, TMDB_REQUEST_TIMEOUT_MS } from './config.js';

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

export interface TmdbRequestOptions {
  path: string;
  token: string;
  query?: Record<string, string | number | boolean | undefined>;
  timeoutMs?: number;
  fetchImpl?: FetchLike;
}

export function buildTmdbUrl(
  path: string,
  query: Record<string, string | number | boolean | undefined> = {},
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = new URL(`${TMDB_BASE_URL}${normalizedPath}`);

  url.searchParams.set('language', TMDB_DEFAULT_LANGUAGE);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      url.searchParams.set(key, String(value));
    }
  }

  return url.toString();
}

export function mapTmdbStatusToHttpsError(status: number): HttpsError {
  if (status === 401 || status === 403) {
    return new HttpsError(
      'failed-precondition',
      'Movie catalog credentials are invalid or missing. Check TMDB_API_TOKEN configuration.',
    );
  }
  if (status === 404) {
    return new HttpsError('not-found', 'The requested movie could not be found.');
  }
  if (status === 429) {
    return new HttpsError(
      'resource-exhausted',
      'Movie catalog rate limit reached. Please wait a moment and try again.',
    );
  }
  return new HttpsError('unavailable', 'Movie catalog is temporarily unavailable.');
}

/**
 * Executes a secret-backed request to TMDB API v3 using Node 22 built-in fetch.
 * Never logs or includes the bearer token in thrown errors.
 */
export async function fetchTmdbJson({
  path,
  token,
  query = {},
  timeoutMs = TMDB_REQUEST_TIMEOUT_MS,
  fetchImpl = fetch,
}: TmdbRequestOptions): Promise<unknown> {
  const trimmedToken = token.trim();
  if (!trimmedToken) {
    throw new HttpsError(
      'failed-precondition',
      'TMDB_API_TOKEN is not configured for the backend.',
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(buildTmdbUrl(path, query), {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${trimmedToken}`,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw mapTmdbStatusToHttpsError(response.status);
    }

    return await response.json();
  } catch (error) {
    if (error instanceof HttpsError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new HttpsError('unavailable', 'Movie catalog request timed out. Please retry.');
    }
    throw new HttpsError('unavailable', 'Unable to reach movie catalog. Please retry.');
  } finally {
    clearTimeout(timer);
  }
}
