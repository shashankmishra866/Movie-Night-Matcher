const AUTH_ERROR_MESSAGES: Record<string, string> = {
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/user-not-found': 'No account found with that email address.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/credential-already-in-use': 'This email is already linked to another account.',
  'auth/provider-already-linked': 'This account is already linked to an email address.',
  'auth/weak-password': 'Password is too weak. Use at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed':
    'Unable to reach Firebase Auth. Check your connection or confirm the local emulator is running.',
  'auth/requires-recent-login': 'Please sign in again before updating your account.',
  'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase Auth.',
};

export function extractAuthErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') {
      return code;
    }
  }
  return null;
}

export function getAuthErrorMessage(error: unknown): string {
  const code = extractAuthErrorCode(error);
  if (code && code in AUTH_ERROR_MESSAGES) {
    return AUTH_ERROR_MESSAGES[code]!;
  }
  if (error instanceof Error && error.message.trim().length > 0 && !code) {
    return error.message;
  }
  return 'Authentication failed. Please try again.';
}
