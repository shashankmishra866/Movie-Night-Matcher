export function extractFunctionErrorCode(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string') {
      return code.replace(/^functions\//, '');
    }
  }
  return null;
}

const DISCOVERY_ERROR_MESSAGES: Record<string, string> = {
  unauthenticated: 'Please sign in again to browse movies.',
  'invalid-argument': 'Some search or filter values are invalid. Try adjusting your filters.',
  'not-found': 'This movie could not be found.',
  'resource-exhausted': 'Too many requests right now. Please wait a moment and try again.',
  'failed-precondition':
    'Movie catalog backend is not configured yet. Start the Functions emulator or configure TMDB_API_TOKEN.',
  unavailable:
    'Unable to reach the movie catalog. Confirm the Functions emulator is running and try again.',
  'deadline-exceeded': 'The request took too long. Please retry.',
  internal: 'Something went wrong while loading movies. Please retry.',
};

export function getDiscoveryErrorMessage(error: unknown): string {
  const code = extractFunctionErrorCode(error);
  if (code && code in DISCOVERY_ERROR_MESSAGES) {
    return DISCOVERY_ERROR_MESSAGES[code]!;
  }
  if (error instanceof Error && error.message.trim().length > 0 && !code) {
    return error.message;
  }
  return 'Could not load movies. Please try again.';
}

export function isRetryableDiscoveryError(error: unknown): boolean {
  const code = extractFunctionErrorCode(error);
  if (!code) {
    return true;
  }
  return code === 'unavailable' || code === 'deadline-exceeded' || code === 'internal';
}
