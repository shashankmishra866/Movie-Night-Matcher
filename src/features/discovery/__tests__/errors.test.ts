import { describe, expect, it } from '@jest/globals';

import {
  extractFunctionErrorCode,
  getDiscoveryErrorMessage,
  isRetryableDiscoveryError,
} from '@/features/discovery/errors';

describe('discovery errors', () => {
  it('strips functions/ prefix from callable error codes', () => {
    expect(extractFunctionErrorCode({ code: 'functions/unavailable' })).toBe('unavailable');
    expect(extractFunctionErrorCode({ code: 'not-found' })).toBe('not-found');
    expect(extractFunctionErrorCode(new Error('network'))).toBeNull();
  });

  it('maps callable codes to friendly messages', () => {
    expect(getDiscoveryErrorMessage({ code: 'functions/unauthenticated' })).toContain('sign in');
    expect(getDiscoveryErrorMessage({ code: 'functions/resource-exhausted' })).toContain(
      'Too many requests',
    );
    expect(getDiscoveryErrorMessage({ code: 'functions/failed-precondition' })).toContain(
      'TMDB_API_TOKEN',
    );
  });

  it('marks only transient errors retryable', () => {
    expect(isRetryableDiscoveryError({ code: 'functions/unavailable' })).toBe(true);
    expect(isRetryableDiscoveryError({ code: 'functions/deadline-exceeded' })).toBe(true);
    expect(isRetryableDiscoveryError({ code: 'functions/invalid-argument' })).toBe(false);
    expect(isRetryableDiscoveryError({ code: 'functions/not-found' })).toBe(false);
    expect(isRetryableDiscoveryError({ code: 'functions/unauthenticated' })).toBe(false);
  });
});
