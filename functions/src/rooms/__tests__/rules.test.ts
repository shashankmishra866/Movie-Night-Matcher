import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

const rulesPath = resolve(__dirname, '../../../../firestore.rules');
const rulesText = readFileSync(rulesPath, 'utf8');

describe('firestore.rules security invariants', () => {
  it('uses rules_version 2 and default-deny fallback', () => {
    assert.match(rulesText, /rules_version\s*=\s*'2'/);
    assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write:\s*if false;/);
  });

  it('denies ALL client writes across every collection', () => {
    assert.equal(/allow\s+write:\s*if\s+(?!false)/.test(rulesText), false);
    assert.equal(/allow\s+(create|update|delete)/.test(rulesText), false);
  });

  it('blocks direct client access to roomCodes lookup table', () => {
    assert.match(rulesText, /match \/roomCodes\/\{code\}\s*\{\s*allow read, write:\s*if false;/);
  });

  it('restricts room reads to participantUids and keeps ballots secret per UID', () => {
    assert.match(rulesText, /request\.auth\.uid in resource\.data\.participantUids/);
    assert.match(
      rulesText,
      /match \/votes\/\{voteId\}\s*\{\s*allow read:\s*if isRoomMember\(roomId\)\s*&&\s*resource\.data\.uid\s*==\s*request\.auth\.uid;/,
    );
  });

  it('restricts user profile, watchlist, and watched history reads to the owner only', () => {
    assert.match(rulesText, /function isOwner\(uid\)\s*\{\s*return isSignedIn\(\)\s*&&\s*request\.auth\.uid\s*==\s*uid;\s*\}/);
    assert.match(
      rulesText,
      /match \/users\/\{uid\}\s*\{\s*allow read:\s*if isOwner\(uid\);\s*allow write:\s*if false;/,
    );
    assert.match(
      rulesText,
      /match \/watchlist\/\{movieId\}\s*\{\s*allow read:\s*if isOwner\(uid\);\s*allow write:\s*if false;/,
    );
    assert.match(
      rulesText,
      /match \/watched\/\{movieId\}\s*\{\s*allow read:\s*if isOwner\(uid\);\s*allow write:\s*if false;/,
    );
  });
});
