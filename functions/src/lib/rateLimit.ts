import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';

export type RateLimitScope =
  | 'tmdb_read'
  | 'tmdb_upstream'
  | 'room_create'
  | 'room_join'
  | 'room_load_more'
  | 'room_write'
  | 'profile_write'
  | 'vote_cast';

export interface RateLimitPolicy {
  maxRequests: number;
  windowMs: number;
  /**
   * Persistent Firestore tracking across serverless instances.
   * Keep memory-only for high-frequency zero-cost guards (cache hits, IP bursts).
   */
  persistent: boolean;
  /**
   * Optional write amortization for high-frequency operations (e.g. swiping).
   * Persists every Nth hit per instance to keep Spark write usage low while
   * bounding cold-start / multi-instance bursts.
   */
  syncEvery?: number;
  message: string;
}

export const RATE_LIMIT_POLICIES: Record<RateLimitScope, RateLimitPolicy> = {
  tmdb_read: {
    maxRequests: 60,
    windowMs: 60_000,
    persistent: false,
    message: 'Too many movie requests. Please wait a moment and try again.',
  },
  tmdb_upstream: {
    maxRequests: 30,
    windowMs: 60_000,
    persistent: true,
    message: 'Too many live catalog requests. Please wait a moment and try again.',
  },
  room_create: {
    maxRequests: 10,
    windowMs: 10 * 60_000,
    persistent: true,
    message: 'Too many rooms created recently. Please wait before creating another.',
  },
  room_join: {
    maxRequests: 20,
    windowMs: 60_000,
    persistent: true,
    message: 'Too many room join attempts. Please wait a moment and try again.',
  },
  room_load_more: {
    maxRequests: 15,
    windowMs: 60_000,
    persistent: true,
    message: 'Too many deck expansion requests. Please wait a moment and try again.',
  },
  room_write: {
    maxRequests: 30,
    windowMs: 60_000,
    persistent: true,
    message: 'Too many room updates. Please wait a moment and try again.',
  },
  profile_write: {
    maxRequests: 40,
    windowMs: 60_000,
    persistent: true,
    message: 'Too many profile updates. Please wait a moment and try again.',
  },
  vote_cast: {
    maxRequests: 90,
    windowMs: 60_000,
    persistent: true,
    syncEvery: 5,
    message: 'Voting too fast. Please wait a moment and try again.',
  },
};

export const HTTP_IP_BURST_LIMIT = {
  maxRequests: 120,
  windowMs: 60_000,
};

/**
 * Lightweight per-instance sliding-window limiter used for zero-write burst
 * protection and cached reads.
 */
export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly message: string;
  private readonly maxTrackedKeys: number;

  constructor(options: {
    maxRequests: number;
    windowMs: number;
    message: string;
    maxTrackedKeys?: number;
  }) {
    this.maxRequests = options.maxRequests;
    this.windowMs = options.windowMs;
    this.message = options.message;
    this.maxTrackedKeys = options.maxTrackedKeys ?? 500;
  }

  consume(key: string, now: number = Date.now()): number {
    const cutoff = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= this.maxRequests) {
      throw new HttpsError('resource-exhausted', this.message);
    }

    recent.push(now);
    this.hits.delete(key);
    this.hits.set(key, recent);

    if (this.hits.size > this.maxTrackedKeys) {
      const oldestKey = this.hits.keys().next().value;
      if (oldestKey !== undefined) {
        this.hits.delete(oldestKey);
      }
    }

    return recent.length;
  }

  clear(): void {
    this.hits.clear();
  }
}

export interface RateLimitWindowDoc {
  windowStartMs: number;
  count: number;
  expiresAt: Timestamp;
}

export interface RateLimitDocRef {
  get(): Promise<{ exists: boolean; data(): unknown }>;
}

export interface RateLimitTxLike {
  get(ref: RateLimitDocRef): Promise<{ exists: boolean; data(): unknown }>;
  set(ref: RateLimitDocRef, data: RateLimitWindowDoc): unknown;
}

export interface RateLimitStore {
  getDocRef(docId: string): RateLimitDocRef;
  runTransaction<R>(fn: (tx: RateLimitTxLike) => Promise<R>): Promise<R>;
}

export function createFirestoreRateLimitStore(db: Firestore): RateLimitStore {
  const collection = db.collection('rateLimits');
  return {
    getDocRef(docId: string) {
      return collection.doc(docId) as unknown as RateLimitDocRef;
    },
    runTransaction<R>(fn: (tx: RateLimitTxLike) => Promise<R>) {
      return db.runTransaction((tx) => fn(tx as unknown as RateLimitTxLike));
    },
  };
}

function sanitizeKeySegment(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 128);
}

/**
 * Persistent fixed-window rate limiter backed by the client-denied Firestore
 * `rateLimits` collection so limits hold across serverless cold starts and instances.
 */
export class FirestoreRateLimiter {
  private readonly store: RateLimitStore;

  constructor(store: RateLimitStore) {
    this.store = store;
  }

  async consume(options: {
    scope: RateLimitScope;
    uid: string;
    incrementBy?: number;
    policy?: RateLimitPolicy;
    now?: number;
  }): Promise<void> {
    const policy = options.policy ?? RATE_LIMIT_POLICIES[options.scope];
    const now = options.now ?? Date.now();
    const incrementBy = Math.max(1, options.incrementBy ?? 1);
    const windowStartMs = Math.floor(now / policy.windowMs) * policy.windowMs;
    const docId = `${options.scope}_${sanitizeKeySegment(options.uid)}`;
    const ref = this.store.getDocRef(docId);

    await this.store.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const existing = snap.exists ? (snap.data() as Partial<RateLimitWindowDoc>) : null;
      const currentCount =
        existing && existing.windowStartMs === windowStartMs && typeof existing.count === 'number'
          ? existing.count
          : 0;
      const nextCount = currentCount + incrementBy;

      if (nextCount > policy.maxRequests) {
        throw new HttpsError('resource-exhausted', policy.message);
      }

      tx.set(ref, {
        windowStartMs,
        count: nextCount,
        expiresAt: Timestamp.fromMillis(windowStartMs + policy.windowMs * 2),
      });
    });
  }
}

export function resolveRateLimitBackend(env: NodeJS.ProcessEnv = process.env): 'firestore' | 'memory' {
  const configured = env.RATE_LIMIT_BACKEND?.trim().toLowerCase();
  if (configured === 'firestore') {
    return 'firestore';
  }
  if (configured === 'memory') {
    return 'memory';
  }
  // Automatically enforce persistent rate limiting in Vercel serverless production.
  if (env.VERCEL === '1') {
    return 'firestore';
  }
  return 'memory';
}

const memoryLimiters = new Map<RateLimitScope, SlidingWindowRateLimiter>();
const pendingSyncCounts = new Map<string, number>();

export const ipBurstLimiter = new SlidingWindowRateLimiter({
  maxRequests: HTTP_IP_BURST_LIMIT.maxRequests,
  windowMs: HTTP_IP_BURST_LIMIT.windowMs,
  message: 'Too many requests from this network. Please wait a moment and try again.',
  maxTrackedKeys: 1_000,
});

function getMemoryLimiter(scope: RateLimitScope): SlidingWindowRateLimiter {
  let limiter = memoryLimiters.get(scope);
  if (!limiter) {
    const policy = RATE_LIMIT_POLICIES[scope];
    limiter = new SlidingWindowRateLimiter({
      maxRequests: policy.maxRequests,
      windowMs: policy.windowMs,
      message: policy.message,
    });
    memoryLimiters.set(scope, limiter);
  }
  return limiter;
}

export async function enforceRateLimit(options: {
  scope: RateLimitScope;
  uid: string;
  getDb?: () => Firestore;
  store?: RateLimitStore;
  now?: number;
}): Promise<void> {
  const policy = RATE_LIMIT_POLICIES[options.scope];
  const now = options.now ?? Date.now();

  // Always check fast per-instance memory limiter first (0 DB reads/writes).
  getMemoryLimiter(options.scope).consume(options.uid, now);

  if (!policy.persistent) {
    return;
  }

  const usePersistent = options.store !== undefined || resolveRateLimitBackend() === 'firestore';
  if (!usePersistent) {
    return;
  }

  const syncEvery = policy.syncEvery ?? 1;
  const syncKey = `${options.scope}:${options.uid}`;
  let incrementBy = 1;
  if (syncEvery > 1) {
    const buffered = (pendingSyncCounts.get(syncKey) ?? 0) + 1;
    if (buffered < syncEvery) {
      pendingSyncCounts.set(syncKey, buffered);
      return;
    }
    pendingSyncCounts.delete(syncKey);
    incrementBy = buffered;
  }

  try {
    const store = options.store ?? createFirestoreRateLimitStore(options.getDb!());
    const limiter = new FirestoreRateLimiter(store);
    await limiter.consume({ scope: options.scope, uid: options.uid, incrementBy, policy, now });
  } catch (error) {
    if (error instanceof HttpsError) {
      throw error;
    }
    // Avoid blocking legitimate users on transient rate-limit document contention;
    // the in-memory limiter above has already enforced local burst protection.
    console.warn(`[rateLimit] Persistent check skipped for scope=${options.scope}`);
  }
}

export function resetRateLimitersForTests(): void {
  for (const limiter of memoryLimiters.values()) {
    limiter.clear();
  }
  pendingSyncCounts.clear();
  ipBurstLimiter.clear();
}
