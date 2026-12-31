import { Timestamp, type DocumentReference, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';

import { getAdminDb } from '../lib/admin.js';
import { enforceRateLimit } from '../lib/rateLimit.js';
import type { VerifiedRequestAuth } from '../lib/types.js';
import { resolveTmdbRuntimeMode } from '../tmdb/config.js';
import { generateRoomCode } from './code.js';
import { fetchRoomDeckPage } from './deck.js';
import {
  appendMoviesBatchInTransaction,
  isRoomExpired,
  recomputeMovieMetrics,
  resolveDisplayName,
  selectNextHostUid,
} from './helpers.js';
import {
  createRoomInputSchema,
  joinRoomInputSchema,
  roomIdInputSchema,
  updateRoomSettingsInputSchema,
} from './schemas.js';
import type {
  ParticipantDoc,
  RoomDoc,
  RoomMatchDoc,
  RoomMatchRule,
  RoomMovieDoc,
  RoomVoteDoc,
} from './types.js';

const MAX_CODE_RESERVATION_ATTEMPTS = 5;
const EMPTY_MOVIE_ID_SET: ReadonlySet<number> = new Set<number>();

function requireAuth(auth: VerifiedRequestAuth | null | undefined): {
  uid: string;
  isAnonymous: boolean;
  displayName: string;
  tokenName?: string | null;
} {
  if (!auth?.uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to access movie rooms.');
  }
  return {
    uid: auth.uid,
    isAnonymous: auth.isAnonymous,
    displayName: resolveDisplayName(undefined, auth.name, auth.isAnonymous),
    tokenName: auth.name,
  };
}

function parseInput<T>(
  schema: {
    safeParse: (
      data: unknown,
    ) =>
      | { success: true; data: T }
      | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };
  },
  raw: unknown,
): T {
  const result = schema.safeParse(raw ?? {});
  if (!result.success) {
    const first = result.error.issues[0];
    throw new HttpsError(
      'invalid-argument',
      first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Invalid request.',
    );
  }
  return result.data;
}

async function recomputeAllRoomMatchesInTransaction(options: {
  db: Firestore;
  tx: FirebaseFirestore.Transaction;
  roomId: string;
  activeParticipantCount: number;
  matchRule: RoomMatchRule;
  now: Timestamp;
  movieDeltas?: Map<number, { likeDelta: number; passDelta: number }>;
}): Promise<number> {
  const { db, tx, roomId, activeParticipantCount, matchRule, now, movieDeltas } = options;
  const roomRef = db.collection('rooms').doc(roomId);
  const moviesSnap = await tx.get(roomRef.collection('movies'));
  const matchesSnap = await tx.get(roomRef.collection('matches'));

  const existingMatchMap = new Map<string, RoomMatchDoc>();
  for (const doc of matchesSnap.docs) {
    existingMatchMap.set(doc.id, doc.data() as RoomMatchDoc);
  }

  let matchCount = 0;

  for (const movieDoc of moviesSnap.docs) {
    const movie = movieDoc.data() as RoomMovieDoc;
    const delta = movieDeltas?.get(movie.id);
    const nextLikeCount = Math.max(0, movie.likeCount + (delta?.likeDelta ?? 0));
    const nextPassCount = Math.max(0, movie.passCount + (delta?.passDelta ?? 0));
    const existingMatch = existingMatchMap.get(movieDoc.id) ?? null;

    const { weightedScore, matchDoc } = recomputeMovieMetrics({
      movie,
      likeCount: nextLikeCount,
      passCount: nextPassCount,
      activeParticipantCount,
      matchRule,
      existingMatchedAt: existingMatch?.matchedAt ?? null,
      now,
    });

    if (
      nextLikeCount !== movie.likeCount ||
      nextPassCount !== movie.passCount ||
      weightedScore !== movie.weightedScore
    ) {
      tx.update(movieDoc.ref, {
        likeCount: nextLikeCount,
        passCount: nextPassCount,
        weightedScore,
      });
    }

    const matchRef = roomRef.collection('matches').doc(movieDoc.id);
    if (matchDoc) {
      tx.set(matchRef, matchDoc);
      matchCount += 1;
    } else if (existingMatch) {
      tx.delete(matchRef);
    }
  }

  return matchCount;
}

/**
 * Loads only document IDs from `users/{hostUid}/watched` via empty field projection
 * (`select()`) when `excludeWatched` is enabled. Performs zero Firestore reads when disabled.
 */
export async function loadHostWatchedMovieIds(
  excludeWatched: boolean,
  fetchIds: () => Promise<ReadonlyArray<{ id: string }>>,
): Promise<ReadonlySet<number>> {
  if (!excludeWatched) {
    return EMPTY_MOVIE_ID_SET;
  }

  const docs = await fetchIds();
  if (docs.length === 0) {
    return EMPTY_MOVIE_ID_SET;
  }

  const ids = new Set<number>();
  for (const doc of docs) {
    const movieId = Number.parseInt(doc.id, 10);
    if (Number.isInteger(movieId) && movieId > 0) {
      ids.add(movieId);
    }
  }
  return ids;
}

async function fetchWatchedDocs(
  db: Firestore,
  hostUid: string,
): Promise<ReadonlyArray<{ id: string }>> {
  const snap = await db.collection('users').doc(hostUid).collection('watched').select().get();
  return snap.docs;
}

export async function handleCreateRoom(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
  rawToken?: string,
) {
  const user = requireAuth(auth);
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'room_create', uid: user.uid, getDb: () => db });

  const input = parseInput(createRoomInputSchema, data);
  const mode = resolveTmdbRuntimeMode(rawToken ?? process.env.TMDB_API_TOKEN);

  if (!mode.useFixtures && !mode.token) {
    throw new HttpsError(
      'failed-precondition',
      'TMDB_API_TOKEN is not configured for the backend.',
    );
  }

  const excludedMovieIds = await loadHostWatchedMovieIds(input.deckFilters.excludeWatched, () =>
    fetchWatchedDocs(db, user.uid),
  );

  const seeded = await fetchRoomDeckPage({
    filters: input.deckFilters,
    page: 1,
    useFixtures: mode.useFixtures,
    token: mode.token,
    excludedMovieIds,
  });

  if (seeded.movies.length === 0) {
    throw new HttpsError(
      'failed-precondition',
      'No movies matched those room filters. Try broader genres or ratings.',
    );
  }

  const roomRef = db.collection('rooms').doc();
  const nowMs = Date.now();
  const now = Timestamp.fromMillis(nowMs);
  const expiresAt = Timestamp.fromMillis(nowMs + input.ttlHours * 60 * 60 * 1000);

  let reservedCode = '';

  for (let attempt = 0; attempt < MAX_CODE_RESERVATION_ATTEMPTS; attempt += 1) {
    const candidate = generateRoomCode();
    const codeRef = db.collection('roomCodes').doc(candidate);

    const reserved = await db.runTransaction(async (tx) => {
      const codeSnap = await tx.get(codeRef);
      if (codeSnap.exists) {
        return false;
      }

      const roomDoc: RoomDoc = {
        code: candidate,
        name: input.name,
        hostUid: user.uid,
        status: 'lobby',
        matchRule: input.matchRule,
        deckFilters: input.deckFilters,
        deckMeta: {
          movieCount: seeded.movies.length,
          currentTmdbPage: seeded.page,
          maxTmdbPages: seeded.totalPages,
          hasMore: seeded.hasMore,
          source: seeded.source,
        },
        participantUids: [user.uid],
        activeParticipantCount: 1,
        maxParticipants: input.maxParticipants,
        matchCount: 0,
        createdAt: now,
        updatedAt: now,
        expiresAt,
        closedAt: null,
        closedReason: null,
      };

      const hostDoc: ParticipantDoc = {
        uid: user.uid,
        displayName: user.displayName,
        isAnonymous: user.isAnonymous,
        role: 'host',
        status: 'active',
        votedCount: 0,
        joinedAt: now,
        lastActiveAt: now,
      };

      tx.set(codeRef, { roomId: roomRef.id, createdAt: now, expiresAt });
      tx.set(roomRef, roomDoc);
      tx.set(roomRef.collection('participants').doc(user.uid), hostDoc);
      return true;
    });

    if (reserved) {
      reservedCode = candidate;
      break;
    }
  }

  if (!reservedCode) {
    throw new HttpsError('aborted', 'Could not allocate a unique room code. Please retry.');
  }

  // Seed movie deck documents in a single batch write (max 20 movies).
  const batch = db.batch();
  seeded.movies.forEach((movie, index) => {
    const movieDoc: RoomMovieDoc = {
      ...movie,
      deckOrder: index,
      likeCount: 0,
      passCount: 0,
      weightedScore: Math.round(movie.voteAverage * 2 * 100) / 100,
      seededAt: now,
    };
    batch.set(roomRef.collection('movies').doc(String(movie.id)), movieDoc);
  });
  await batch.commit();

  return {
    roomId: roomRef.id,
    code: reservedCode,
    status: 'lobby' as const,
    movieCount: seeded.movies.length,
    source: seeded.source,
  };
}

export async function handleJoinRoomByCode(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
) {
  const user = requireAuth(auth);
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'room_join', uid: user.uid, getDb: () => db });

  const input = parseInput(joinRoomInputSchema, data);
  const displayName = resolveDisplayName(input.displayName, user.tokenName, user.isAnonymous);

  const codeSnap = await db.collection('roomCodes').doc(input.code).get();
  if (!codeSnap.exists) {
    throw new HttpsError('not-found', 'No room found with that invite code.');
  }

  const roomId = codeSnap.data()?.roomId as string | undefined;
  if (!roomId) {
    throw new HttpsError('internal', 'Room code record is corrupted.');
  }

  const roomRef = db.collection('rooms').doc(roomId);
  const participantRef = roomRef.collection('participants').doc(user.uid);
  const nowMs = Date.now();
  const now = Timestamp.fromMillis(nowMs);

  return db.runTransaction(async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists) {
      throw new HttpsError('not-found', 'This room no longer exists.');
    }

    const room = roomSnap.data() as RoomDoc;

    if (isRoomExpired(room, nowMs)) {
      if (room.status !== 'expired') {
        tx.update(roomRef, {
          status: 'expired',
          closedAt: now,
          closedReason: 'expired',
          updatedAt: now,
        });
      }
      throw new HttpsError('failed-precondition', 'This room has expired and is read-only.');
    }

    if (room.status === 'closed') {
      throw new HttpsError(
        'failed-precondition',
        'This room is closed and cannot accept new members.',
      );
    }

    const participantSnap = await tx.get(participantRef);
    const alreadyActive =
      participantSnap.exists && (participantSnap.data() as ParticipantDoc).status === 'active';

    if (alreadyActive) {
      tx.update(participantRef, { lastActiveAt: now, displayName });
      return { roomId, code: room.code, status: room.status, alreadyJoined: true };
    }

    if (room.activeParticipantCount >= room.maxParticipants) {
      throw new HttpsError(
        'resource-exhausted',
        `This room is full (${room.maxParticipants} participants maximum).`,
      );
    }

    const nextActiveCount = room.activeParticipantCount + 1;
    const nextParticipantUids = room.participantUids.includes(user.uid)
      ? room.participantUids
      : [...room.participantUids, user.uid];

    // If a returning member had prior votes, restore their vote contribution atomically.
    const movieDeltas = new Map<number, { likeDelta: number; passDelta: number }>();
    if (participantSnap.exists) {
      const priorVotesSnap = await tx.get(
        roomRef.collection('votes').where('uid', '==', user.uid),
      );
      for (const voteDoc of priorVotesSnap.docs) {
        const vote = voteDoc.data() as RoomVoteDoc;
        movieDeltas.set(vote.movieId, {
          likeDelta: vote.decision === 'like' ? 1 : 0,
          passDelta: vote.decision === 'pass' ? 1 : 0,
        });
      }
    }

    const matchCount = await recomputeAllRoomMatchesInTransaction({
      db,
      tx,
      roomId,
      activeParticipantCount: nextActiveCount,
      matchRule: room.matchRule,
      now,
      movieDeltas,
    });

    if (participantSnap.exists) {
      tx.update(participantRef, {
        status: 'active',
        role: room.hostUid === user.uid ? 'host' : 'member',
        displayName,
        isAnonymous: user.isAnonymous,
        lastActiveAt: now,
      });
    } else {
      const newParticipant: ParticipantDoc = {
        uid: user.uid,
        displayName,
        isAnonymous: user.isAnonymous,
        role: 'member',
        status: 'active',
        votedCount: 0,
        joinedAt: now,
        lastActiveAt: now,
      };
      tx.set(participantRef, newParticipant);
    }

    tx.update(roomRef, {
      participantUids: nextParticipantUids,
      activeParticipantCount: nextActiveCount,
      matchCount,
      updatedAt: now,
    });

    return { roomId, code: room.code, status: room.status, alreadyJoined: false };
  });
}

export async function handleStartRoomVoting(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
) {
  const user = requireAuth(auth);
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'room_write', uid: user.uid, getDb: () => db });

  const input = parseInput(roomIdInputSchema, data);
  const roomRef = db.collection('rooms').doc(input.roomId);
  const nowMs = Date.now();
  const now = Timestamp.fromMillis(nowMs);

  return db.runTransaction(async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists) {
      throw new HttpsError('not-found', 'Room not found.');
    }

    const room = roomSnap.data() as RoomDoc;
    if (room.hostUid !== user.uid) {
      throw new HttpsError('permission-denied', 'Only the room host can start voting.');
    }

    if (isRoomExpired(room, nowMs)) {
      if (room.status !== 'expired') {
        tx.update(roomRef, {
          status: 'expired',
          closedAt: now,
          closedReason: 'expired',
          updatedAt: now,
        });
      }
      throw new HttpsError('failed-precondition', 'This room has expired.');
    }

    if (room.status === 'closed') {
      throw new HttpsError('failed-precondition', 'Cannot start voting in a closed room.');
    }

    if (room.status === 'voting') {
      return { roomId: input.roomId, status: 'voting' as const };
    }

    tx.update(roomRef, { status: 'voting', updatedAt: now });
    return { roomId: input.roomId, status: 'voting' as const };
  });
}

export async function handleUpdateRoomSettings(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
) {
  const user = requireAuth(auth);
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'room_write', uid: user.uid, getDb: () => db });

  const input = parseInput(updateRoomSettingsInputSchema, data);
  const roomRef = db.collection('rooms').doc(input.roomId);
  const nowMs = Date.now();
  const now = Timestamp.fromMillis(nowMs);

  return db.runTransaction(async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists) {
      throw new HttpsError('not-found', 'Room not found.');
    }

    const room = roomSnap.data() as RoomDoc;
    if (room.hostUid !== user.uid) {
      throw new HttpsError('permission-denied', 'Only the room host can change room settings.');
    }

    if (isRoomExpired(room, nowMs)) {
      if (room.status !== 'expired') {
        tx.update(roomRef, {
          status: 'expired',
          closedAt: now,
          closedReason: 'expired',
          updatedAt: now,
        });
      }
      throw new HttpsError('failed-precondition', 'This room has expired and is read-only.');
    }

    if (room.status === 'closed') {
      throw new HttpsError('failed-precondition', 'Closed rooms are read-only.');
    }

    const matchCount = await recomputeAllRoomMatchesInTransaction({
      db,
      tx,
      roomId: input.roomId,
      activeParticipantCount: room.activeParticipantCount,
      matchRule: input.matchRule,
      now,
    });

    tx.update(roomRef, {
      matchRule: input.matchRule,
      matchCount,
      updatedAt: now,
    });

    return {
      roomId: input.roomId,
      matchRule: input.matchRule,
      matchCount,
    };
  });
}

export async function handleLoadMoreRoomMovies(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
  rawToken?: string,
) {
  const user = requireAuth(auth);
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'room_load_more', uid: user.uid, getDb: () => db });

  const input = parseInput(roomIdInputSchema, data);
  const mode = resolveTmdbRuntimeMode(rawToken ?? process.env.TMDB_API_TOKEN);
  const roomRef = db.collection('rooms').doc(input.roomId);
  const nowMs = Date.now();
  const now = Timestamp.fromMillis(nowMs);

  const preCheck = await roomRef.get();
  if (!preCheck.exists) {
    throw new HttpsError('not-found', 'Room not found.');
  }

  const preRoom = preCheck.data() as RoomDoc;
  if (!preRoom.participantUids.includes(user.uid)) {
    throw new HttpsError('permission-denied', 'You must be an active member of this room.');
  }
  if (isRoomExpired(preRoom, nowMs) || preRoom.status === 'closed') {
    throw new HttpsError('failed-precondition', 'This room is closed or expired.');
  }
  if (!preRoom.deckMeta.hasMore) {
    return { addedCount: 0, hasMore: false, movieCount: preRoom.deckMeta.movieCount };
  }

  const targetPage = preRoom.deckMeta.currentTmdbPage + 1;
  const excludeWatched = preRoom.deckFilters.excludeWatched === true;
  const excludedMovieIds = await loadHostWatchedMovieIds(excludeWatched, () =>
    fetchWatchedDocs(db, preRoom.hostUid),
  );
  const seeded = await fetchRoomDeckPage({
    filters: preRoom.deckFilters,
    page: targetPage,
    useFixtures: mode.useFixtures,
    token: mode.token,
    excludedMovieIds,
  });

  // Transaction lock prevents duplicate deck appends when two members paginate simultaneously.
  return db.runTransaction(async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists) {
      throw new HttpsError('not-found', 'Room not found.');
    }

    const room = roomSnap.data() as RoomDoc;
    if (isRoomExpired(room, nowMs) || room.status === 'closed') {
      throw new HttpsError('failed-precondition', 'This room is closed or expired.');
    }
    if (!room.deckMeta.hasMore || room.deckMeta.currentTmdbPage >= targetPage) {
      return {
        addedCount: 0,
        hasMore: room.deckMeta.hasMore,
        movieCount: room.deckMeta.movieCount,
      };
    }

    // All reads complete before any writes inside appendMoviesBatchInTransaction.
    const { addedCount, nextOrder } = await appendMoviesBatchInTransaction<DocumentReference>({
      tx,
      getMovieRef: (movieId) => roomRef.collection('movies').doc(String(movieId)),
      movies: seeded.movies,
      startingOrder: room.deckMeta.movieCount,
      now,
    });

    tx.update(roomRef, {
      deckMeta: {
        ...room.deckMeta,
        movieCount: nextOrder,
        currentTmdbPage: seeded.page,
        maxTmdbPages: seeded.totalPages,
        hasMore: seeded.hasMore,
      },
      updatedAt: now,
    });

    return {
      addedCount,
      hasMore: seeded.hasMore,
      movieCount: nextOrder,
    };
  });
}

export async function handleLeaveRoom(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
) {
  const user = requireAuth(auth);
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'room_write', uid: user.uid, getDb: () => db });

  const input = parseInput(roomIdInputSchema, data);
  const roomRef = db.collection('rooms').doc(input.roomId);
  const participantRef = roomRef.collection('participants').doc(user.uid);
  const now = Timestamp.now();

  return db.runTransaction(async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists) {
      throw new HttpsError('not-found', 'Room not found.');
    }

    const room = roomSnap.data() as RoomDoc;
    const participantSnap = await tx.get(participantRef);
    if (!participantSnap.exists || (participantSnap.data() as ParticipantDoc).status !== 'active') {
      return { roomId: input.roomId, status: room.status, left: false };
    }

    const allParticipantsSnap = await tx.get(roomRef.collection('participants'));
    const allParticipants = allParticipantsSnap.docs.map((doc) => doc.data() as ParticipantDoc);
    const nextParticipantUids = room.participantUids.filter((uid) => uid !== user.uid);
    const nextActiveCount = nextParticipantUids.length;

    const departingVotesSnap = await tx.get(
      roomRef.collection('votes').where('uid', '==', user.uid),
    );
    const movieDeltas = new Map<number, { likeDelta: number; passDelta: number }>();
    for (const voteDoc of departingVotesSnap.docs) {
      const vote = voteDoc.data() as RoomVoteDoc;
      movieDeltas.set(vote.movieId, {
        likeDelta: vote.decision === 'like' ? -1 : 0,
        passDelta: vote.decision === 'pass' ? -1 : 0,
      });
    }

    if (nextActiveCount === 0) {
      tx.update(participantRef, {
        status: 'left',
        role: 'member',
        lastActiveAt: now,
      });
      tx.update(roomRef, {
        participantUids: [],
        activeParticipantCount: 0,
        status: room.status === 'expired' ? 'expired' : 'closed',
        closedAt: room.closedAt ?? now,
        closedReason: room.closedReason ?? 'empty',
        updatedAt: now,
      });
      return { roomId: input.roomId, status: 'closed' as const, left: true };
    }

    // Recompute matches (performs tx.get reads on movies & matches) BEFORE any tx.update writes.
    const matchCount = await recomputeAllRoomMatchesInTransaction({
      db,
      tx,
      roomId: input.roomId,
      activeParticipantCount: nextActiveCount,
      matchRule: room.matchRule,
      now,
      movieDeltas,
    });

    let nextHostUid = room.hostUid;
    let promotedHostUid: string | null = null;
    if (room.hostUid === user.uid) {
      const promotedUid = selectNextHostUid(allParticipants, user.uid);
      if (promotedUid) {
        nextHostUid = promotedUid;
        promotedHostUid = promotedUid;
      }
    }

    tx.update(participantRef, {
      status: 'left',
      role: 'member',
      lastActiveAt: now,
    });
    if (promotedHostUid) {
      tx.update(roomRef.collection('participants').doc(promotedHostUid), { role: 'host' });
    }

    tx.update(roomRef, {
      hostUid: nextHostUid,
      participantUids: nextParticipantUids,
      activeParticipantCount: nextActiveCount,
      matchCount,
      updatedAt: now,
    });

    return {
      roomId: input.roomId,
      status: room.status,
      left: true,
      nextHostUid,
    };
  });
}

export async function handleCloseRoom(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
) {
  const user = requireAuth(auth);
  const db = getAdminDb();
  await enforceRateLimit({ scope: 'room_write', uid: user.uid, getDb: () => db });

  const input = parseInput(roomIdInputSchema, data);
  const roomRef = db.collection('rooms').doc(input.roomId);
  const now = Timestamp.now();

  return db.runTransaction(async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists) {
      throw new HttpsError('not-found', 'Room not found.');
    }

    const room = roomSnap.data() as RoomDoc;
    if (room.hostUid !== user.uid) {
      throw new HttpsError('permission-denied', 'Only the room host can close this room.');
    }

    if (room.status === 'closed' || room.status === 'expired') {
      return { roomId: input.roomId, status: room.status };
    }

    // Preserve participantUids so existing members retain read-only access to matches & picks.
    tx.update(roomRef, {
      status: 'closed',
      closedAt: now,
      closedReason: 'host_closed',
      updatedAt: now,
    });

    return { roomId: input.roomId, status: 'closed' as const };
  });
}
