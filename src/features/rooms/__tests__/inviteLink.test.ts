import { describe, expect, it } from '@jest/globals';

import {
  parseInviteCodeFromUrl,
  resolveInviteAction,
  shouldSkipDuplicateJoinNavigation,
} from '@/features/rooms/inviteLink';

describe('invitation deep-link parser & handoff', () => {
  it('parses valid invite codes from custom scheme, https, and relative links', () => {
    expect(parseInviteCodeFromUrl('movienightmatcher://rooms/join?code=K7M4PX')).toBe('K7M4PX');
    expect(parseInviteCodeFromUrl('https://movienight.app/rooms/join?code=k7m-4px')).toBe('K7M4PX');
    expect(parseInviteCodeFromUrl('/rooms/join?code=ab-c23d')).toBe('ABC23D');
  });

  it('rejects malformed URLs, wrong routes, and invalid room codes', () => {
    expect(parseInviteCodeFromUrl(null)).toBeNull();
    expect(parseInviteCodeFromUrl('')).toBeNull();
    expect(parseInviteCodeFromUrl('not a url')).toBeNull();
    expect(parseInviteCodeFromUrl('https://movienight.app/movie/900001?code=K7M4PX')).toBeNull();
    expect(parseInviteCodeFromUrl('https://movienight.app/rooms/join?code=00OO11')).toBeNull();
    expect(parseInviteCodeFromUrl('https://movienight.app/rooms/join?code=ABC')).toBeNull();
    expect(parseInviteCodeFromUrl('https://movienight.app/rooms/join')).toBeNull();
  });

  it('stores pending invite while signed out and navigates directly when signed in', () => {
    expect(
      resolveInviteAction({
        url: 'movienightmatcher://rooms/join?code=K7M4PX',
        isAuthenticated: false,
      }),
    ).toEqual({ type: 'store_pending', code: 'K7M4PX' });

    expect(
      resolveInviteAction({
        url: 'movienightmatcher://rooms/join?code=K7M4PX',
        isAuthenticated: true,
      }),
    ).toEqual({ type: 'navigate', code: 'K7M4PX' });

    expect(
      resolveInviteAction({
        url: 'movienightmatcher://rooms/join?code=INVALID',
        isAuthenticated: false,
      }),
    ).toEqual({ type: 'ignore' });
  });

  it('skips duplicate navigation when already on /rooms/join with the same code', () => {
    expect(
      shouldSkipDuplicateJoinNavigation({
        currentPathname: '/rooms/join',
        currentCodeParam: 'k7m-4px',
        targetCode: 'K7M4PX',
      }),
    ).toBe(true);
    expect(
      shouldSkipDuplicateJoinNavigation({
        currentPathname: '/rooms/join/',
        currentCodeParam: ['K7M4PX'],
        targetCode: 'K7M4PX',
      }),
    ).toBe(true);
    expect(
      shouldSkipDuplicateJoinNavigation({
        currentPathname: '/rooms/join',
        currentCodeParam: 'ABC23D',
        targetCode: 'K7M4PX',
      }),
    ).toBe(false);
    expect(
      shouldSkipDuplicateJoinNavigation({
        currentPathname: '/',
        currentCodeParam: 'K7M4PX',
        targetCode: 'K7M4PX',
      }),
    ).toBe(false);
    expect(
      shouldSkipDuplicateJoinNavigation({
        currentPathname: '/rooms/join',
        currentCodeParam: undefined,
        targetCode: 'K7M4PX',
      }),
    ).toBe(false);
  });
});
