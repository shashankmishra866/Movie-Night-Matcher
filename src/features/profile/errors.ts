export function extractProfileErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') {
      return code.replace(/^(functions|firestore)\//, '');
    }
  }
  return null;
}

const PROFILE_ERROR_MESSAGES: Record<string, string> = {
  unauthenticated: 'Please sign in to manage your profile and lists.',
  'permission-denied': 'You can only access your own profile and lists.',
  'not-found': 'That saved item could not be found.',
  'invalid-argument': 'Some profile details are invalid. Please check your selection.',
  'failed-precondition': 'Unable to complete this profile update right now.',
  'resource-exhausted': 'Too many requests. Please wait a moment and try again.',
  unavailable: 'Unable to reach the Profile service. Check your connection or local emulator.',
  'deadline-exceeded': 'The request timed out. Please retry.',
  aborted: 'A concurrent update occurred. Please try again.',
  internal: 'Something went wrong while saving your profile. Please retry.',
};

export function getProfileErrorMessage(error: unknown): string {
  const code = extractProfileErrorCode(error);
  if (code && code in PROFILE_ERROR_MESSAGES) {
    return PROFILE_ERROR_MESSAGES[code]!;
  }
  if (error instanceof Error && error.message.trim().length > 0 && !code) {
    return error.message;
  }
  return 'Profile request failed. Please try again.';
}

export function isRetryableProfileError(error: unknown): boolean {
  const code = extractProfileErrorCode(error);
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
