import { httpsCallable } from 'firebase/functions';

import { getFirebaseFunctions } from '@/lib/firebase';

import {
  markWatchedInputSchema,
  markWatchedResultSchema,
  savePreferencesInputSchema,
  savePreferencesResultSchema,
  toggleWatchlistInputSchema,
  toggleWatchlistResultSchema,
} from './schemas';
import type {
  MarkWatchedInput,
  MarkWatchedResult,
  SavePreferencesInput,
  SavePreferencesResult,
  ToggleWatchlistInput,
  ToggleWatchlistResult,
} from './types';

function parseOrThrow<T>(
  schema: {
    safeParse: (
      value: unknown,
    ) => { success: true; data: T } | { success: false; error: { issues: { message: string }[] } };
  },
  data: unknown,
  label: string,
): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const detail = result.error.issues[0]?.message;
    throw new Error(
      detail ? `Invalid ${label}: ${detail}` : `Received invalid ${label} data from the server.`,
    );
  }
  return result.data;
}

export async function savePreferences(input: SavePreferencesInput): Promise<SavePreferencesResult> {
  const payload = parseOrThrow(savePreferencesInputSchema, input, 'preferences request');
  const callable = httpsCallable<typeof payload, unknown>(
    getFirebaseFunctions(),
    'savePreferences',
  );
  const response = await callable(payload);
  return parseOrThrow(savePreferencesResultSchema, response.data, 'preferences response');
}

export async function toggleWatchlist(input: ToggleWatchlistInput): Promise<ToggleWatchlistResult> {
  const payload = parseOrThrow(toggleWatchlistInputSchema, input, 'watchlist request');
  const callable = httpsCallable<typeof payload, unknown>(
    getFirebaseFunctions(),
    'toggleWatchlist',
  );
  const response = await callable(payload);
  return parseOrThrow(toggleWatchlistResultSchema, response.data, 'watchlist response');
}

export async function markWatched(input: MarkWatchedInput): Promise<MarkWatchedResult> {
  const payload = parseOrThrow(markWatchedInputSchema, input, 'watched request');
  const callable = httpsCallable<typeof payload, unknown>(getFirebaseFunctions(), 'markWatched');
  const response = await callable(payload);
  return parseOrThrow(markWatchedResultSchema, response.data, 'watched response');
}
