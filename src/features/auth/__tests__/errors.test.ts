import { describe, expect, it } from '@jest/globals';

import { extractAuthErrorCode, getAuthErrorMessage } from '@/features/auth/errors';

describe('auth errors', () => {
  it('extracts firebase error code from object', () => {
    expect(extractAuthErrorCode({ code: 'auth/invalid-credential' })).toBe(
      'auth/invalid-credential',
    );
    expect(extractAuthErrorCode(new Error('plain error'))).toBeNull();
    expect(extractAuthErrorCode(null)).toBeNull();
  });

  it('maps known Firebase Auth error codes to friendly messages', () => {
    expect(getAuthErrorMessage({ code: 'auth/invalid-credential' })).toBe(
      'Incorrect email or password.',
    );
    expect(getAuthErrorMessage({ code: 'auth/credential-already-in-use' })).toBe(
      'This email is already linked to another account.',
    );
    expect(getAuthErrorMessage({ code: 'auth/provider-already-linked' })).toBe(
      'This account is already linked to an email address.',
    );
    expect(getAuthErrorMessage({ code: 'auth/network-request-failed' })).toContain(
      'local emulator',
    );
  });

  it('returns plain Error messages when no Firebase code is present', () => {
    expect(getAuthErrorMessage(new Error('No active session found.'))).toBe(
      'No active session found.',
    );
  });

  it('falls back safely for unknown error codes', () => {
    expect(getAuthErrorMessage({ code: 'auth/some-future-code' })).toBe(
      'Authentication failed. Please try again.',
    );
  });
});
