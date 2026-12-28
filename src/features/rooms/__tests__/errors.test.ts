import { describe, expect, it } from '@jest/globals';

import {
  extractRoomErrorCode,
  getRoomErrorMessage,
  isRetryableRoomError,
  isTerminalVoteError,
} from '@/features/rooms/errors';

describe('rooms error helpers', () => {
  it('normalizes functions/ and firestore/ error prefixes', () => {
    expect(extractRoomErrorCode({ code: 'functions/failed-precondition' })).toBe(
      'failed-precondition',
    );
    expect(extractRoomErrorCode({ code: 'firestore/permission-denied' })).toBe('permission-denied');
  });

  it('distinguishes retryable network errors from terminal closed/expired errors', () => {
    expect(isRetryableRoomError({ code: 'functions/unavailable' })).toBe(true);
    expect(isRetryableRoomError({ code: 'functions/deadline-exceeded' })).toBe(true);
    expect(isRetryableRoomError({ code: 'functions/failed-precondition' })).toBe(false);

    expect(isTerminalVoteError({ code: 'functions/failed-precondition' })).toBe(true);
    expect(isTerminalVoteError({ code: 'functions/permission-denied' })).toBe(true);
    expect(isTerminalVoteError({ code: 'functions/unavailable' })).toBe(false);
  });

  it('returns clear user-facing messages', () => {
    expect(getRoomErrorMessage({ code: 'functions/resource-exhausted' })).toContain('12');
    expect(getRoomErrorMessage({ code: 'functions/not-found' })).toContain('not found');
  });
});
