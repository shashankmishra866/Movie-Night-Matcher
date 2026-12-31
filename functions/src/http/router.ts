import type { IncomingMessage, ServerResponse } from 'node:http';

import { HttpsError, type FunctionsErrorCode } from 'firebase-functions/v2/https';

import { getAdminAuth } from '../lib/admin.js';
import { ipBurstLimiter } from '../lib/rateLimit.js';
import type { VerifiedRequestAuth } from '../lib/types.js';
import { handleCastVote } from '../matching/handlers.js';
import {
  executeMarkWatched,
  executeSavePreferences,
  executeToggleWatchlist,
} from '../profile/index.js';
import {
  handleCloseRoom,
  handleCreateRoom,
  handleJoinRoomByCode,
  handleLeaveRoom,
  handleLoadMoreRoomMovies,
  handleStartRoomVoting,
  handleUpdateRoomSettings,
} from '../rooms/handlers.js';
import {
  handleTmdbDiscoverMovies,
  handleTmdbGetGenres,
  handleTmdbGetMovieDetails,
  handleTmdbGetMovieList,
  handleTmdbGetTrendingMovies,
  handleTmdbSearchMovies,
} from '../tmdb/handlers.js';

export type ApiHandlerFn = (auth: VerifiedRequestAuth, data: unknown) => Promise<unknown>;

export type ApiRouteMap = Record<string, ApiHandlerFn>;

export const MAX_REQUEST_BODY_BYTES = 64 * 1024; // 64 KB

export const DEFAULT_API_ROUTES: ApiRouteMap = {
  // TMDB proxy (6)
  tmdbGetGenres: (auth, data) => handleTmdbGetGenres(auth, data),
  tmdbGetMovieList: (auth, data) => handleTmdbGetMovieList(auth, data),
  tmdbGetTrendingMovies: (auth, data) => handleTmdbGetTrendingMovies(auth, data),
  tmdbDiscoverMovies: (auth, data) => handleTmdbDiscoverMovies(auth, data),
  tmdbSearchMovies: (auth, data) => handleTmdbSearchMovies(auth, data),
  tmdbGetMovieDetails: (auth, data) => handleTmdbGetMovieDetails(auth, data),
  // Rooms (7)
  createRoom: (auth, data) => handleCreateRoom(auth, data),
  joinRoomByCode: (auth, data) => handleJoinRoomByCode(auth, data),
  startRoomVoting: (auth, data) => handleStartRoomVoting(auth, data),
  updateRoomSettings: (auth, data) => handleUpdateRoomSettings(auth, data),
  loadMoreRoomMovies: (auth, data) => handleLoadMoreRoomMovies(auth, data),
  leaveRoom: (auth, data) => handleLeaveRoom(auth, data),
  closeRoom: (auth, data) => handleCloseRoom(auth, data),
  // Matching (1)
  castVote: (auth, data) => handleCastVote(auth, data),
  // Profile (3)
  savePreferences: (auth, data) => executeSavePreferences(auth, data),
  toggleWatchlist: (auth, data) => executeToggleWatchlist(auth, data),
  markWatched: (auth, data) => executeMarkWatched(auth, data),
};

export const API_ENDPOINT_NAMES = Object.keys(DEFAULT_API_ROUTES) as readonly string[];

const HTTPS_ERROR_STATUS_MAP: Partial<Record<FunctionsErrorCode, number>> = {
  'invalid-argument': 400,
  'failed-precondition': 400,
  'out-of-range': 400,
  unauthenticated: 401,
  'permission-denied': 403,
  'not-found': 404,
  'already-exists': 409,
  aborted: 409,
  'resource-exhausted': 429,
  cancelled: 499,
  internal: 500,
  unimplemented: 501,
  unavailable: 503,
  'deadline-exceeded': 504,
  'data-loss': 500,
};

export function mapHttpsErrorToStatus(code: FunctionsErrorCode): number {
  return HTTPS_ERROR_STATUS_MAP[code] ?? 500;
}

export function parseAllowedOrigins(raw: string | undefined): ReadonlySet<string> {
  if (!raw) {
    return new Set();
  }
  const origins = new Set<string>();
  for (const part of raw.split(',')) {
    const trimmed = part.trim().replace(/\/+$/, '');
    if (!trimmed || trimmed === '*') {
      // Wildcard CORS is intentionally disallowed for authenticated API requests.
      continue;
    }
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        origins.add(parsed.origin);
      }
    } catch {
      // Ignore malformed origin entries.
    }
  }
  return origins;
}

export function normalizeEndpointName(rawUrl: string | undefined, queryEndpoint?: string): string {
  if (queryEndpoint && typeof queryEndpoint === 'string') {
    return queryEndpoint.replace(/^\/+|\/+$/g, '').trim();
  }
  if (!rawUrl) {
    return '';
  }
  try {
    const pathname = new URL(rawUrl, 'http://localhost').pathname;
    const match = /^\/api\/([^/?#]+)\/?$/.exec(pathname);
    return match?.[1] ?? '';
  } catch {
    return '';
  }
}

export interface HttpRequestLike {
  method?: string;
  url?: string;
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string };
  [Symbol.asyncIterator]?: () => AsyncIterator<Buffer | string>;
}

export interface HttpResponseLike {
  statusCode: number;
  setHeader(name: string, value: string): unknown;
  end(chunk?: string): unknown;
}

function getHeader(
  headers: Record<string, string | string[] | undefined>,
  name: string,
): string | undefined {
  const direct = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(direct)) {
    return direct[0];
  }
  return direct;
}

function sendJson(res: HttpResponseLike, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function sendError(res: HttpResponseLike, status: number, code: string, message: string): void {
  sendJson(res, status, { error: { code, message } });
}

function resolveClientIp(req: HttpRequestLike): string {
  const forwarded = getHeader(req.headers, 'x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) {
      return first;
    }
  }
  return req.socket?.remoteAddress?.trim() || 'unknown';
}

function extractBearerToken(authorization: string | undefined): string | null {
  if (!authorization) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/.exec(authorization.trim());
  const token = match?.[1];
  return token && token.length >= 10 ? token : null;
}

async function parseRequestBody(
  req: HttpRequestLike,
): Promise<{ ok: true; data: unknown } | { ok: false; status: number; code: string; message: string }> {
  // Vercel Node runtime pre-parses JSON requests onto `req.body`.
  if (req.body !== undefined) {
    if (req.body === null || req.body === '') {
      return { ok: true, data: {} };
    }
    if (typeof req.body === 'string') {
      if (Buffer.byteLength(req.body, 'utf8') > MAX_REQUEST_BODY_BYTES) {
        return {
          ok: false,
          status: 413,
          code: 'invalid-argument',
          message: 'Request payload is too large.',
        };
      }
      try {
        return { ok: true, data: JSON.parse(req.body) };
      } catch {
        return {
          ok: false,
          status: 400,
          code: 'invalid-argument',
          message: 'Request body must be valid JSON.',
        };
      }
    }
    if (typeof req.body === 'object') {
      if (Buffer.byteLength(JSON.stringify(req.body), 'utf8') > MAX_REQUEST_BODY_BYTES) {
        return {
          ok: false,
          status: 413,
          code: 'invalid-argument',
          message: 'Request payload is too large.',
        };
      }
      return { ok: true, data: req.body };
    }
    return {
      ok: false,
      status: 400,
      code: 'invalid-argument',
      message: 'Request body must be a JSON object.',
    };
  }

  // Raw IncomingMessage stream fallback (local Node HTTP tests / adapters).
  if (typeof req[Symbol.asyncIterator] !== 'function') {
    return { ok: true, data: {} };
  }

  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req as AsyncIterable<Buffer | string>) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'utf8') : chunk;
    totalBytes += buf.byteLength;
    if (totalBytes > MAX_REQUEST_BODY_BYTES) {
      return {
        ok: false,
        status: 413,
        code: 'invalid-argument',
        message: 'Request payload is too large.',
      };
    }
    chunks.push(buf);
  }

  if (totalBytes === 0) {
    return { ok: true, data: {} };
  }

  try {
    const rawText = Buffer.concat(chunks).toString('utf8').trim();
    return { ok: true, data: rawText ? JSON.parse(rawText) : {} };
  } catch {
    return {
      ok: false,
      status: 400,
      code: 'invalid-argument',
      message: 'Request body must be valid JSON.',
    };
  }
}

export interface ApiRouterOptions {
  routes?: ApiRouteMap;
  allowedOrigins?: ReadonlySet<string>;
  verifyIdToken?: (token: string) => Promise<VerifiedRequestAuth>;
  enableIpRateLimit?: boolean;
}

async function defaultVerifyIdToken(token: string): Promise<VerifiedRequestAuth> {
  const decoded = await getAdminAuth().verifyIdToken(token);
  const firebaseClaim = decoded.firebase as { sign_in_provider?: string } | undefined;
  return {
    uid: decoded.uid,
    isAnonymous: firebaseClaim?.sign_in_provider === 'anonymous',
    name: typeof decoded.name === 'string' ? decoded.name : null,
  };
}

export function createApiHandler(options: ApiRouterOptions = {}) {
  const routes = options.routes ?? DEFAULT_API_ROUTES;
  const verifyIdToken = options.verifyIdToken ?? defaultVerifyIdToken;
  const enableIpRateLimit = options.enableIpRateLimit ?? true;

  return async function handleApiRequest(
    req: HttpRequestLike | IncomingMessage,
    res: HttpResponseLike | ServerResponse,
  ): Promise<void> {
    const allowedOrigins = options.allowedOrigins ?? parseAllowedOrigins(process.env.ALLOWED_ORIGINS);
    const origin = getHeader(req.headers, 'origin')?.trim().replace(/\/+$/, '');
    const method = (req.method ?? '').toUpperCase();

    // Always apply strict CORS allowlisting when an Origin header is present.
    // Requests without Origin (native Android app) proceed straight to auth checks.
    if (origin) {
      if (!allowedOrigins.has(origin)) {
        res.setHeader('Vary', 'Origin');
        sendError(res, 403, 'permission-denied', 'Origin is not allowed.');
        return;
      }
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Max-Age', '86400');
    }

    if (method === 'OPTIONS') {
      res.statusCode = 204;
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.end();
      return;
    }

    const queryParam = (req as HttpRequestLike).query?.endpoint;
    const rawEndpoint = Array.isArray(queryParam) ? queryParam[0] : queryParam;
    const endpoint = normalizeEndpointName(req.url, rawEndpoint);

    if (endpoint === 'health') {
      if (method !== 'GET') {
        res.setHeader('Allow', 'GET, OPTIONS');
        sendError(res, 405, 'invalid-argument', 'Method not allowed.');
        return;
      }
      sendJson(res, 200, { status: 'ok', endpoints: API_ENDPOINT_NAMES.length });
      return;
    }

    const handler = Object.prototype.hasOwnProperty.call(routes, endpoint)
      ? routes[endpoint]
      : undefined;
    if (!handler) {
      sendError(res, 404, 'not-found', 'Unknown API endpoint.');
      return;
    }

    if (method !== 'POST') {
      res.setHeader('Allow', 'POST, OPTIONS');
      sendError(res, 405, 'invalid-argument', 'Method not allowed. Use POST.');
      return;
    }

    if (enableIpRateLimit) {
      try {
        ipBurstLimiter.consume(resolveClientIp(req as HttpRequestLike));
      } catch (error) {
        if (error instanceof HttpsError) {
          sendError(res, 429, error.code, error.message);
          return;
        }
      }
    }

    const token = extractBearerToken(getHeader(req.headers, 'authorization'));
    if (!token) {
      sendError(res, 401, 'unauthenticated', 'Missing or invalid Authorization bearer token.');
      return;
    }

    let auth: VerifiedRequestAuth;
    try {
      auth = await verifyIdToken(token);
    } catch {
      sendError(res, 401, 'unauthenticated', 'Invalid or expired authentication token.');
      return;
    }

    const parsedBody = await parseRequestBody(req as HttpRequestLike);
    if (!parsedBody.ok) {
      sendError(res, parsedBody.status, parsedBody.code, parsedBody.message);
      return;
    }

    try {
      const result = await handler(auth, parsedBody.data);
      sendJson(res, 200, { data: result });
    } catch (error) {
      if (error instanceof HttpsError) {
        sendError(res, mapHttpsErrorToStatus(error.code), error.code, error.message);
        return;
      }
      // Log only the endpoint name, never payloads, tokens, or raw error objects.
      console.error(`[api] Unhandled error in endpoint=${endpoint}`);
      sendError(res, 500, 'internal', 'An unexpected server error occurred.');
    }
  };
}
