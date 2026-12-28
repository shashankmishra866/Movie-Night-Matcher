import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { initializeApp } from 'firebase-admin/app';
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
      const app = initializeApp({ projectId }, `rules-test-${Date.now()}`);
      const db = getFirestore(app);
      const roomId = `integration-room-${Date.now()}`;

      await db.collection('roomCodes').doc('ZZTEST').set({ roomId });
      await db.collection('rooms').doc(roomId).set({
        code: 'ZZTEST',
        name: 'Emulator Rules Test',
        hostUid: 'user-a',
        status: 'voting',
        participantUids: ['user-a', 'user-b'],
        activeParticipantCount: 2,
      });
      await db.collection('rooms').doc(roomId).collection('votes').doc('user-a_900001').set({
        uid: 'user-a',
        movieId: 900001,
        decision: 'like',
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
      const codeRes = await fetch(`${base}/roomCodes/ZZTEST`, {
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
    });
  },
);
