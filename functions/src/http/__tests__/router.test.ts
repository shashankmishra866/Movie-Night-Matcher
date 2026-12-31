import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import { HttpsError } from 'firebase-functions/v2/https';

import { resolveServiceAccountEnv } from '../../lib/admin.js';
import { resetRateLimitersForTests } from '../../lib/rateLimit.js';
import {
  API_ENDPOINT_NAMES,
  createApiHandler,
  MAX_REQUEST_BODY_BYTES,
  parseAllowedOrigins,
  type ApiRouteMap,
  type HttpRequestLike,
  type HttpResponseLike,
} from '../router.js';

function createMockResponse() {
  const headers = new Map<string, string>();
  let body = '';
  const res: HttpResponseLike = {
    statusCode: 200,
    setHeader(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
    },
    end(chunk?: string) {
      if (chunk) {
        body += chunk;
      }
    },
  };
  return {
    res,
    headers,
    getBody: () => body,
    getJson: () => (body ? (JSON.parse(body) as Record<string, unknown>) : null),
  };
}

function makeReq(overrides: Partial<HttpRequestLike> = {}): HttpRequestLike {
  return {
    method: 'POST',
    url: '/api/tmdbGetGenres',
    headers: {
      authorization: 'Bearer valid-firebase-id-token',
      'content-type': 'application/json',
    },
    body: {},
    socket: { remoteAddress: '127.0.0.1' },
    ...overrides,
  };
}

describe('HTTP API router & security', () => {
  beforeEach(() => {
    resetRateLimitersForTests();
  });

  it('registers all 17 expected endpoints', () => {
    assert.equal(API_ENDPOINT_NAMES.length, 17);
    const expected = [
      'tmdbGetGenres',
      'tmdbGetMovieList',
      'tmdbGetTrendingMovies',
      'tmdbDiscoverMovies',
      'tmdbSearchMovies',
      'tmdbGetMovieDetails',
      'createRoom',
      'joinRoomByCode',
      'startRoomVoting',
      'updateRoomSettings',
      'loadMoreRoomMovies',
      'leaveRoom',
      'closeRoom',
      'castVote',
      'savePreferences',
      'toggleWatchlist',
      'markWatched',
    ];
    assert.deepEqual([...API_ENDPOINT_NAMES].sort(), [...expected].sort());
  });

  it('routes all 17 endpoints and returns wrapped data payloads', async () => {
    const called: string[] = [];
    const routes: ApiRouteMap = {};
    for (const name of API_ENDPOINT_NAMES) {
      routes[name] = async (auth, data) => {
        called.push(name);
        return { endpoint: name, uid: auth.uid, echo: data };
      };
    }

    const handler = createApiHandler({
      routes,
      allowedOrigins: new Set(['https://movie-night.web.app']),
      verifyIdToken: async () => ({ uid: 'user-123', isAnonymous: false }),
      enableIpRateLimit: false,
    });

    for (const name of API_ENDPOINT_NAMES) {
      const mock = createMockResponse();
      await handler(
        makeReq({
          url: `/api/${name}`,
          query: { endpoint: name },
          body: { hello: name },
        }),
        mock.res,
      );
      assert.equal(mock.res.statusCode, 200);
      assert.deepEqual(mock.getJson(), {
        data: { endpoint: name, uid: 'user-123', echo: { hello: name } },
      });
    }

    assert.equal(called.length, 17);
  });

  it('exposes GET /api/health without requiring authentication or leaking secrets', async () => {
    const handler = createApiHandler({
      allowedOrigins: new Set(['https://movie-night.web.app']),
    });
    const mock = createMockResponse();
    await handler(makeReq({ method: 'GET', url: '/api/health', headers: {} }), mock.res);
    assert.equal(mock.res.statusCode, 200);
    assert.deepEqual(mock.getJson(), { status: 'ok', endpoints: 17 });
  });

  it('rejects unknown endpoints (404) and wrong methods (405)', async () => {
    const handler = createApiHandler({
      verifyIdToken: async () => ({ uid: 'u1', isAnonymous: false }),
    });

    const missing = createMockResponse();
    await handler(makeReq({ url: '/api/doesNotExist' }), missing.res);
    assert.equal(missing.res.statusCode, 404);

    const wrongMethod = createMockResponse();
    await handler(makeReq({ method: 'GET', url: '/api/tmdbGetGenres' }), wrongMethod.res);
    assert.equal(wrongMethod.res.statusCode, 405);
    assert.equal(wrongMethod.headers.get('allow'), 'POST, OPTIONS');
  });

  it('enforces strict CORS allowlisting without wildcards', async () => {
    const parsed = parseAllowedOrigins(
      'https://movie-night.web.app/, *, invalid-origin, https://movie-night.firebaseapp.com',
    );
    assert.deepEqual(
      [...parsed].sort(),
      ['https://movie-night.firebaseapp.com', 'https://movie-night.web.app'],
    );

    const handler = createApiHandler({
      allowedOrigins: parsed,
      routes: { tmdbGetGenres: async () => ({ ok: true }) },
      verifyIdToken: async () => ({ uid: 'u1', isAnonymous: false }),
    });

    // Allowed preflight
    const preflightOk = createMockResponse();
    await handler(
      makeReq({
        method: 'OPTIONS',
        headers: { origin: 'https://movie-night.web.app' },
      }),
      preflightOk.res,
    );
    assert.equal(preflightOk.res.statusCode, 204);
    assert.equal(preflightOk.headers.get('access-control-allow-origin'), 'https://movie-night.web.app');
    assert.equal(preflightOk.headers.get('vary'), 'Origin');

    // Disallowed origin rejected before auth
    const blocked = createMockResponse();
    await handler(
      makeReq({
        method: 'POST',
        headers: { origin: 'https://evil.example.com', authorization: 'Bearer valid-token-value' },
      }),
      blocked.res,
    );
    assert.equal(blocked.res.statusCode, 403);
    assert.equal(blocked.headers.get('access-control-allow-origin'), undefined);

    // Requests without Origin header (native Android) proceed to auth normally
    const nativeReq = createMockResponse();
    await handler(makeReq({ headers: { authorization: 'Bearer valid-token-value' } }), nativeReq.res);
    assert.equal(nativeReq.res.statusCode, 200);
  });

  it('rejects missing, malformed, and invalid/expired bearer tokens with 401', async () => {
    let handlerCalled = false;
    const handler = createApiHandler({
      routes: {
        createRoom: async () => {
          handlerCalled = true;
          return {};
        },
      },
      verifyIdToken: async () => {
        throw new Error('Firebase ID token has expired.');
      },
    });

    for (const headers of [
      {},
      { authorization: 'Basic abcdefghijkl' },
      { authorization: 'Bearer short' },
      { authorization: 'Bearer expired-token-value' },
    ]) {
      const mock = createMockResponse();
      await handler(makeReq({ url: '/api/createRoom', headers }), mock.res);
      assert.equal(mock.res.statusCode, 401);
      assert.equal((mock.getJson()?.error as { code: string }).code, 'unauthenticated');
    }

    assert.equal(handlerCalled, false);
  });

  it('rejects malformed JSON (400) and oversized payloads (413)', async () => {
    const handler = createApiHandler({
      routes: { tmdbSearchMovies: async () => ({ ok: true }) },
      verifyIdToken: async () => ({ uid: 'u1', isAnonymous: false }),
    });

    const badJson = createMockResponse();
    await handler(makeReq({ url: '/api/tmdbSearchMovies', body: '{not-json' }), badJson.res);
    assert.equal(badJson.res.statusCode, 400);

    const oversized = createMockResponse();
    await handler(
      makeReq({
        url: '/api/tmdbSearchMovies',
        body: { query: 'a'.repeat(MAX_REQUEST_BODY_BYTES + 100) },
      }),
      oversized.res,
    );
    assert.equal(oversized.res.statusCode, 413);
  });

  it('maps HttpsError codes cleanly and sanitizes unexpected internal errors', async () => {
    const handler = createApiHandler({
      routes: {
        castVote: async () => {
          throw new HttpsError('resource-exhausted', 'Rate limited.');
        },
        closeRoom: async () => {
          throw new Error('secret-db-password-leak');
        },
      },
      verifyIdToken: async () => ({ uid: 'u1', isAnonymous: false }),
    });

    const limited = createMockResponse();
    await handler(makeReq({ url: '/api/castVote' }), limited.res);
    assert.equal(limited.res.statusCode, 429);
    assert.deepEqual(limited.getJson(), {
      error: { code: 'resource-exhausted', message: 'Rate limited.' },
    });

    const crashed = createMockResponse();
    await handler(makeReq({ url: '/api/closeRoom' }), crashed.res);
    assert.equal(crashed.res.statusCode, 500);
    assert.equal(crashed.getBody().includes('secret-db-password-leak'), false);
    assert.deepEqual(crashed.getJson(), {
      error: { code: 'internal', message: 'An unexpected server error occurred.' },
    });
  });

  it('validates explicit firebase-admin service account env vars safely', () => {
    assert.equal(resolveServiceAccountEnv({}), null);
    assert.throws(() => resolveServiceAccountEnv({ FIREBASE_PROJECT_ID: 'proj' }));
    const parsed = resolveServiceAccountEnv({
      FIREBASE_PROJECT_ID: 'movie-night-prod',
      FIREBASE_CLIENT_EMAIL: 'admin@movie-night-prod.iam.gserviceaccount.com',
      FIREBASE_PRIVATE_KEY: 'line1\\nline2',
    });
    assert.deepEqual(parsed, {
      projectId: 'movie-night-prod',
      clientEmail: 'admin@movie-night-prod.iam.gserviceaccount.com',
      privateKey: 'line1\nline2',
    });
  });
});
