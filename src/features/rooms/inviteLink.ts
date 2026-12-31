import { normalizeRoomCode, ROOM_CODE_LENGTH, ROOM_CODE_PATTERN } from './schemas';

/**
 * Extracts and validates a 6-character room invite code from incoming deep links.
 * Supports custom scheme (`movienightmatcher://rooms/join?code=K7M4PX`),
 * https links (`https://host/rooms/join?code=k7m-4px`), and relative paths.
 * Returns null for malformed URLs, unrelated routes, or invalid room codes.
 */
export function parseInviteCodeFromUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return null;
  }
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.length > 500) {
    return null;
  }

  try {
    const parsed = new URL(trimmed, 'https://movie-night-matcher.local');
    const isHttpOrRelative = parsed.protocol === 'http:' || parsed.protocol === 'https:';
    const isCustomJoin =
      !isHttpOrRelative &&
      parsed.hostname.toLowerCase() === 'rooms' &&
      /^\/join\/?$/i.test(parsed.pathname);
    const isPathJoin = /\/rooms\/join\/?$/i.test(parsed.pathname);

    if (!isPathJoin && !isCustomJoin) {
      return null;
    }

    const rawCode = parsed.searchParams.get('code');
    if (!rawCode) {
      return null;
    }

    const normalized = normalizeRoomCode(rawCode);
    if (normalized.length !== ROOM_CODE_LENGTH || !ROOM_CODE_PATTERN.test(normalized)) {
      return null;
    }
    return normalized;
  } catch {
    return null;
  }
}

export function resolveInviteAction(options: {
  url: string | null | undefined;
  isAuthenticated: boolean;
}):
  | { type: 'ignore' }
  | { type: 'store_pending'; code: string }
  | { type: 'navigate'; code: string } {
  const code = parseInviteCodeFromUrl(options.url);
  if (!code) {
    return { type: 'ignore' };
  }
  return options.isAuthenticated ? { type: 'navigate', code } : { type: 'store_pending', code };
}

/**
 * Returns true when Expo Router has already opened `/rooms/join` for the exact
 * same invite code so initial-URL handling does not push a duplicate screen.
 */
export function shouldSkipDuplicateJoinNavigation(options: {
  currentPathname: string;
  currentCodeParam?: string | string[] | null;
  targetCode: string;
}): boolean {
  const normalizedPath = options.currentPathname.replace(/\/+$/, '');
  if (normalizedPath !== '/rooms/join') {
    return false;
  }
  const rawParam = Array.isArray(options.currentCodeParam)
    ? options.currentCodeParam[0]
    : options.currentCodeParam;
  if (!rawParam) {
    return false;
  }
  return normalizeRoomCode(rawParam) === normalizeRoomCode(options.targetCode);
}
