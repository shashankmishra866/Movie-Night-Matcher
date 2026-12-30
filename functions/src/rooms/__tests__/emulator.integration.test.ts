import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { deleteApp, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;
const authEmulatorHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;

/**
 * Live Firestore Emulator integration test.
 * Runs only when FIRESTORE_EMULATOR_HOST is active so unit test runs never
 * silently fake emulator results.
 */
describe(
  'Firestore Emulator security & rules integration',
  { skip: !emulatorHost || !authEmulatorHost },
  () => {
    it('allows member reads, denies non-member reads, blocks other-user ballots, and denies writes', async () => {
      const projectId = process.env.GCLOUD_PROJECT ?? 'demo-movie-night-matcher';
      const stamp = Date.now();
      const app = initializeApp({ projectId }, `rules-test-${stamp}`);
      const db = getFirestore(app);
      const roomId = `integration-room-${stamp}`;
      const testCode = `TEST_${stamp}`;

      const codeRef = db.collection('roomCodes').doc(testCode);
      const roomRef = db.collection('rooms').doc(roomId);
      const voteRef = roomRef.collection('votes').doc('user-a_900001');
      const ownerUid = `profile-owner-${stamp}`;
      const userRef = db.collection('users').doc(ownerUid);
      const watchlistRef = userRef.collection('watchlist').doc('900001');
      const watchedRef = userRef.collection('watched').doc('900001');

      try {
        await codeRef.set({ roomId });
        await roomRef.set({
          code: testCode,
          name: 'Emulator Rules Test',
          hostUid: 'user-a',
          status: 'voting',
          participantUids: ['user-a', 'user-b'],
          activeParticipantCount: 2,
        });
        await voteRef.set({
          uid: 'user-a',
          movieId: 900001,
          decision: 'like',
        });
        await userRef.set({
          favoriteGenreIds: [878],
          preferredRegion: 'IN',
        });
        await watchlistRef.set({
          movieId: 900001,
          title: 'Orbital Horizon',
        });
        await watchedRef.set({
          movieId: 900001,
          title: 'Orbital Horizon',
          rating: 5,
        });

        const base = `http://${emulatorHost}/v1/projects/${projectId}/databases/(default)/documents`;
        const makeToken = (uid: string) =>
          Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url') +
          '.' +
          Buffer.from(
            JSON.stringify({
              iss: `https://securetoken.google.com/${projectId}`,
              aud: projectId,
              user_id: uid,
              sub: uid,
            }),
          ).toString('base64url') +
          '.';

        // Non-member cannot read room
        const outsiderRes = await fetch(`${base}/rooms/${roomId}`, {
          headers: { Authorization: `Bearer ${makeToken('outsider')}` },
        });
        assert.equal(outsiderRes.status, 403);

        // Member CAN read room
        const memberRes = await fetch(`${base}/rooms/${roomId}`, {
          headers: { Authorization: `Bearer ${makeToken('user-b')}` },
        });
        assert.equal(memberRes.status, 200);

        // Member B CANNOT read Member A's secret ballot
        const ballotRes = await fetch(`${base}/rooms/${roomId}/votes/user-a_900001`, {
          headers: { Authorization: `Bearer ${makeToken('user-b')}` },
        });
        assert.equal(ballotRes.status, 403);

        // Member A CAN read their own ballot
        const ownBallotRes = await fetch(`${base}/rooms/${roomId}/votes/user-a_900001`, {
          headers: { Authorization: `Bearer ${makeToken('user-a')}` },
        });
        assert.equal(ownBallotRes.status, 200);

        // roomCodes enumeration blocked
        const codeRes = await fetch(`${base}/roomCodes/${testCode}`, {
          headers: { Authorization: `Bearer ${makeToken('user-a')}` },
        });
        assert.equal(codeRes.status, 403);

        // Direct client write blocked
        const writeRes = await fetch(`${base}/rooms/${roomId}?updateMask.fieldPaths=status`, {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${makeToken('user-a')}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ fields: { status: { stringValue: 'closed' } } }),
        });
        assert.equal(writeRes.status, 403);

        // Profile/watchlist/watched owner-only read rules and zero client writes
        const ownProfileRes = await fetch(`${base}/users/${ownerUid}`, {
          headers: { Authorization: `Bearer ${makeToken(ownerUid)}` },
        });
        assert.equal(ownProfileRes.status, 200);

        const otherProfileRes = await fetch(`${base}/users/${ownerUid}`, {
          headers: { Authorization: `Bearer ${makeToken('user-b')}` },
        });
        assert.equal(otherProfileRes.status, 403);

        const ownWatchlistRes = await fetch(`${base}/users/${ownerUid}/watchlist/900001`, {
          headers: { Authorization: `Bearer ${makeToken(ownerUid)}` },
        });
        assert.equal(ownWatchlistRes.status, 200);

        const otherWatchlistRes = await fetch(`${base}/users/${ownerUid}/watchlist/900001`, {
          headers: { Authorization: `Bearer ${makeToken('user-b')}` },
        });
        assert.equal(otherWatchlistRes.status, 403);

        const ownWatchedRes = await fetch(`${base}/users/${ownerUid}/watched/900001`, {
          headers: { Authorization: `Bearer ${makeToken(ownerUid)}` },
        });
        assert.equal(ownWatchedRes.status, 200);

        const otherWatchedRes = await fetch(`${base}/users/${ownerUid}/watched/900001`, {
          headers: { Authorization: `Bearer ${makeToken('user-b')}` },
        });
        assert.equal(otherWatchedRes.status, 403);

        const profileWriteRes = await fetch(
          `${base}/users/${ownerUid}?updateMask.fieldPaths=preferredRegion`,
          {
            method: 'PATCH',
            headers: {
              Authorization: `Bearer ${makeToken(ownerUid)}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ fields: { preferredRegion: { stringValue: 'US' } } }),
          },
        );
        assert.equal(profileWriteRes.status, 403);
      } finally {
        // Delete ONLY the exact synthetic documents created by this test run.
        await Promise.allSettled([
          watchlistRef.delete(),
          watchedRef.delete(),
          userRef.delete(),
          voteRef.delete(),
          roomRef.delete(),
          codeRef.delete(),
        ]);
        await deleteApp(app);
      }
    });
  },
);
