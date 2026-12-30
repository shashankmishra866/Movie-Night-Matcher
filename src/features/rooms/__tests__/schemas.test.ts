import { describe, expect, it } from '@jest/globals';

import {
  createRoomFormSchema,
  joinRoomFormSchema,
  normalizeRoomCode,
  roomMatchRuleSchema,
} from '@/features/rooms/schemas';
import { MAX_ROOM_PARTICIPANTS } from '@/features/rooms/types';

describe('rooms client schemas', () => {
  it('defaults to unanimous, 24h TTL, excludeWatched=false, and max 12 participants', () => {
    const parsed = createRoomFormSchema.parse({ name: 'Movie Night' });
    expect(parsed.matchRule).toEqual({ mode: 'unanimous', thresholdRatio: null });
    expect(parsed.ttlHours).toBe(24);
    expect(parsed.maxParticipants).toBe(MAX_ROOM_PARTICIPANTS);
    expect(parsed.deckFilters.excludeWatched).toBe(false);
    expect(parsed.deckFilters.genreIds).toEqual([]);

    const withFilters = createRoomFormSchema.parse({
      name: 'Sci-Fi Night',
      deckFilters: { category: 'popular', genreIds: [878, 53], excludeWatched: true },
    });
    expect(withFilters.deckFilters.excludeWatched).toBe(true);
    expect(withFilters.deckFilters.genreIds).toEqual([878, 53]);

    expect(
      createRoomFormSchema.safeParse({
        name: 'Too Many Genres',
        deckFilters: { genreIds: [1, 2, 3, 4, 5, 6] },
      }).success,
    ).toBe(false);
  });

  it('enforces approved threshold presets (50%, 67%, 75%)', () => {
    expect(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.5 }).success).toBe(
      true,
    );
    expect(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.67 }).success).toBe(
      true,
    );
    expect(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.75 }).success).toBe(
      true,
    );
    expect(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.6 }).success).toBe(
      false,
    );
    expect(roomMatchRuleSchema.safeParse({ mode: 'unanimous', thresholdRatio: 0.5 }).success).toBe(
      false,
    );
  });

  it('normalizes room codes and rejects ambiguous characters', () => {
    expect(normalizeRoomCode(' k7m-4px ')).toBe('K7M4PX');
    expect(joinRoomFormSchema.parse({ code: 'k7m-4px' }).code).toBe('K7M4PX');
    expect(joinRoomFormSchema.safeParse({ code: '01OIAA' }).success).toBe(false);
  });

  it('rejects unsupported TTLs and participant limits above 12', () => {
    expect(createRoomFormSchema.safeParse({ name: 'Test', ttlHours: 12 }).success).toBe(false);
    expect(createRoomFormSchema.safeParse({ name: 'Test', maxParticipants: 13 }).success).toBe(
      false,
    );
  });
});
