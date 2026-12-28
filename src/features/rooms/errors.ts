export function extractRoomErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') {
      return code.replace(/^(functions|firestore)\//, '');
    }
  }
  return null;
}

const ROOM_ERROR_MESSAGES: Record<string, string> = {
  unauthenticated: 'Please sign in to access movie rooms.',
  'permission-denied': 'You do not have permission for this room action.',
  'not-found': 'Room or movie not found. Double-check the invite code.',
  'invalid-argument': 'Some room or vote details are invalid. Please check your input.',
  'failed-precondition': 'This room is closed, expired, or not ready for voting.',
  'resource-exhausted': 'This room is full (maximum 12 participants) or rate-limited.',
  unavailable: 'Unable to reach the Rooms service. Check your connection or local emulator.',
  'deadline-exceeded': 'The request timed out. Please retry.',
  aborted: 'A concurrent update occurred. Please try again.',
  internal: 'Something went wrong while updating the room. Please retry.',
};

export function getRoomErrorMessage(error: unknown): string {
  const code = extractRoomErrorCode(error);
  if (code && code in ROOM_ERROR_MESSAGES) {
    return ROOM_ERROR_MESSAGES[code]!;
  }
  if (error instanceof Error && error.message.trim().length > 0 && !code) {
    return error.message;
  }
  return 'Room request failed. Please try again.';
}

export function isRetryableRoomError(error: unknown): boolean {
  const code = extractRoomErrorCode(error);
  if (!code) {
    return true;
  }
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    code === 'internal'
  );
}

/**
 * Returns true when a queued vote should be permanently dropped instead of retried
 * (for example, when the room closed/expired or access was revoked).
 */
export function isTerminalVoteError(error: unknown): boolean {
  const code = extractRoomErrorCode(error);
  return (
    code === 'failed-precondition' ||
    code === 'permission-denied' ||
    code === 'not-found' ||
    code === 'invalid-argument' ||
    code === 'unauthenticated'
  );
}
