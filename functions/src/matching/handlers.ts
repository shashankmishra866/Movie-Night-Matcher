import { Timestamp } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';

import { getAdminDb } from '../lib/admin.js';
import { enforceRateLimit } from '../lib/rateLimit.js';
import type { VerifiedRequestAuth } from '../lib/types.js';
import { isRoomExpired, recomputeMovieMetrics } from '../rooms/helpers.js';
import { castVoteInputSchema } from '../rooms/schemas.js';
import type {
  ParticipantDoc,
  RoomDoc,
  RoomMatchDoc,
  RoomMovieDoc,
  RoomVoteDoc,
} from '../rooms/types.js';
import { applyVoteDelta } from './scoring.js';

/**
 * Server-authoritative vote submission & match evaluation inside a Firestore transaction.
 * Enforces membership, room status, expiration, movie existence, idempotent retries,
 * rate limiting, and secret ballots (matches never expose individual voter UIDs).
 */
export async function handleCastVote(
  auth: VerifiedRequestAuth | null | undefined,
  data: unknown,
) {
  const uid = auth?.uid;
  if (!uid) {
    throw new HttpsError('unauthenticated', 'Please sign in to vote on movies.');
  }

  const db = getAdminDb();
  await enforceRateLimit({ scope: 'vote_cast', uid, getDb: () => db });

  const parsed = castVoteInputSchema.safeParse(data ?? {});
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new HttpsError(
      'invalid-argument',
      first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Invalid vote request.',
    );
  }

  const { roomId, movieId, decision, clientVoteId } = parsed.data;
  const roomRef = db.collection('rooms').doc(roomId);
  const participantRef = roomRef.collection('participants').doc(uid);
  const movieRef = roomRef.collection('movies').doc(String(movieId));
  const voteRef = roomRef.collection('votes').doc(`${uid}_${movieId}`);
  const matchRef = roomRef.collection('matches').doc(String(movieId));

  const nowMs = Date.now();
  const now = Timestamp.fromMillis(nowMs);

  return db.runTransaction(async (tx) => {
    const roomSnap = await tx.get(roomRef);
    if (!roomSnap.exists) {
      throw new HttpsError('not-found', 'Room not found.');
    }

    const room = roomSnap.data() as RoomDoc;
    if (!room.participantUids.includes(uid)) {
      throw new HttpsError('permission-denied', 'Only active room participants can vote.');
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

    if (room.status !== 'voting') {
      throw new HttpsError(
        'failed-precondition',
        room.status === 'lobby'
          ? 'Voting has not started yet.'
          : 'This room is closed and read-only.',
      );
    }

    const [participantSnap, movieSnap, voteSnap, matchSnap] = await Promise.all([
      tx.get(participantRef),
      tx.get(movieRef),
      tx.get(voteRef),
      tx.get(matchRef),
    ]);

    if (!participantSnap.exists || (participantSnap.data() as ParticipantDoc).status !== 'active') {
      throw new HttpsError('permission-denied', 'You are no longer an active participant.');
    }
    if (!movieSnap.exists) {
      throw new HttpsError('not-found', 'Movie is not in this room deck.');
    }

    const participant = participantSnap.data() as ParticipantDoc;
    const movie = movieSnap.data() as RoomMovieDoc;
    const existingVote = voteSnap.exists ? (voteSnap.data() as RoomVoteDoc) : null;
    const existingMatch = matchSnap.exists ? (matchSnap.data() as RoomMatchDoc) : null;

    // Idempotent retry handling for flaky connections / offline queue flushes.
    if (
      existingVote &&
      (existingVote.clientVoteId === clientVoteId || existingVote.decision === decision)
    ) {
      return {
        movieId,
        decision: existingVote.decision,
        duplicate: true,
        matchCreated: false,
        match: existingMatch,
        roomStatus: room.status,
      };
    }

    const delta = applyVoteDelta({
      previousDecision: existingVote?.decision ?? null,
      nextDecision: decision,
      likeCount: movie.likeCount,
      passCount: movie.passCount,
    });

    const { weightedScore, matchDoc } = recomputeMovieMetrics({
      movie,
      likeCount: delta.likeCount,
      passCount: delta.passCount,
      activeParticipantCount: room.activeParticipantCount,
      matchRule: room.matchRule,
      existingMatchedAt: existingMatch?.matchedAt ?? null,
      now,
    });

    const voteDoc: RoomVoteDoc = {
      uid,
      movieId,
      decision,
      clientVoteId,
      updatedAt: now,
    };

    tx.set(voteRef, voteDoc);
    tx.update(movieRef, {
      likeCount: delta.likeCount,
      passCount: delta.passCount,
      weightedScore,
    });
    tx.update(participantRef, {
      votedCount: participant.votedCount + delta.votedCountDelta,
      lastActiveAt: now,
    });

    let matchCountDelta = 0;
    let matchCreated = false;
    if (matchDoc) {
      tx.set(matchRef, matchDoc);
      if (!existingMatch) {
        matchCountDelta = 1;
        matchCreated = true;
      }
    } else if (existingMatch) {
      tx.delete(matchRef);
      matchCountDelta = -1;
    }

    tx.update(roomRef, {
      matchCount: Math.max(0, room.matchCount + matchCountDelta),
      updatedAt: now,
    });

    return {
      movieId,
      decision,
      duplicate: false,
      matchCreated,
      match: matchDoc,
      roomStatus: room.status,
    };
  });
}
