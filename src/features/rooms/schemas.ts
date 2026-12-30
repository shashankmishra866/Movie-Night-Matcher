import { z } from 'zod';

import { DEFAULT_ROOM_TTL_HOURS, MAX_ROOM_PARTICIPANTS } from './types';

export const ROOM_CODE_LENGTH = 6;
export const ROOM_CODE_PATTERN = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

export function normalizeRoomCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

export const thresholdPresetSchema = z.union([z.literal(0.5), z.literal(0.67), z.literal(0.75)]);

export const roomMatchRuleSchema = z
  .object({
    mode: z.enum(['unanimous', 'threshold']).default('unanimous'),
    thresholdRatio: thresholdPresetSchema.nullable().default(null),
  })
  .superRefine((rule, ctx) => {
    if (rule.mode === 'threshold' && rule.thresholdRatio === null) {
      ctx.addIssue({
        code: 'custom',
        path: ['thresholdRatio'],
        message: 'Select a majority threshold (50%, 67%, or 75%).',
      });
    }
    if (rule.mode === 'unanimous' && rule.thresholdRatio !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['thresholdRatio'],
        message: 'Threshold must be empty in unanimous mode.',
      });
    }
  });

export const roomDeckCategorySchema = z.enum([
  'trending',
  'popular',
  'top_rated',
  'now_playing',
  'upcoming',
  'discover',
]);

export const roomDeckFiltersSchema = z.object({
  category: roomDeckCategorySchema.default('trending'),
  genreIds: z.array(z.number().int().positive()).max(5).default([]),
  minRating: z.number().min(0).max(10).nullable().default(null),
  year: z.number().int().min(1888).max(2035).nullable().default(null),
  excludeWatched: z.boolean().default(false),
});

export const roomTtlHoursSchema = z
  .union([z.literal(6), z.literal(24), z.literal(48)])
  .default(DEFAULT_ROOM_TTL_HOURS);

export const roomCodeInputSchema = z
  .string()
  .transform((value) => normalizeRoomCode(value))
  .refine(
    (code) => code.length === ROOM_CODE_LENGTH && ROOM_CODE_PATTERN.test(code),
    'Enter a valid 6-character room code.',
  );

export const createRoomFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Room name must be at least 2 characters.')
    .max(50, 'Room name must be 50 characters or fewer.'),
  matchRule: roomMatchRuleSchema.default({ mode: 'unanimous', thresholdRatio: null }),
  deckFilters: roomDeckFiltersSchema.default({
    category: 'trending',
    genreIds: [],
    minRating: null,
    year: null,
    excludeWatched: false,
  }),
  ttlHours: roomTtlHoursSchema,
  maxParticipants: z
    .number()
    .int()
    .min(2, 'Allow at least 2 participants.')
    .max(MAX_ROOM_PARTICIPANTS, `Maximum ${MAX_ROOM_PARTICIPANTS} participants per room.`)
    .default(MAX_ROOM_PARTICIPANTS),
});

export const joinRoomFormSchema = z.object({
  code: roomCodeInputSchema,
  displayName: z.string().trim().min(1).max(40).optional(),
});
