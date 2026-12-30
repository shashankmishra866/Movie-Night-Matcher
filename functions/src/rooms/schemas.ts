import { z } from 'zod';

import { ROOM_CODE_LENGTH, ROOM_CODE_PATTERN, normalizeRoomCode } from './code.js';

export const ALLOWED_THRESHOLD_PRESETS = [0.5, 0.67, 0.75] as const;
export const ALLOWED_TTL_HOURS = [6, 24, 48] as const;
export const MAX_ROOM_PARTICIPANTS = 12;
export const DEFAULT_ROOM_TTL_HOURS = 24;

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
        message: 'thresholdRatio must be 0.5, 0.67, or 0.75 when mode is threshold.',
      });
    }
    if (rule.mode === 'unanimous' && rule.thresholdRatio !== null) {
      ctx.addIssue({
        code: 'custom',
        path: ['thresholdRatio'],
        message: 'thresholdRatio must be null when mode is unanimous.',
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
    'Room code must be 6 valid letters or numbers.',
  );

export const createRoomInputSchema = z.object({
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
    .min(2, 'Room must allow at least 2 participants.')
    .max(MAX_ROOM_PARTICIPANTS, `Room can have at most ${MAX_ROOM_PARTICIPANTS} participants.`)
    .default(MAX_ROOM_PARTICIPANTS),
});

export const joinRoomInputSchema = z.object({
  code: roomCodeInputSchema,
  displayName: z.string().trim().min(1).max(40).optional(),
});

export const roomIdInputSchema = z.object({
  roomId: z.string().trim().min(1, 'roomId is required.').max(128),
});

export const updateRoomSettingsInputSchema = z.object({
  roomId: z.string().trim().min(1, 'roomId is required.').max(128),
  matchRule: roomMatchRuleSchema,
});

export const castVoteInputSchema = z.object({
  roomId: z.string().trim().min(1, 'roomId is required.').max(128),
  movieId: z.number().int().positive(),
  decision: z.enum(['like', 'pass']),
  clientVoteId: z
    .string()
    .trim()
    .min(4, 'clientVoteId is required.')
    .max(128),
});

export type CreateRoomInput = z.infer<typeof createRoomInputSchema>;
export type JoinRoomInput = z.infer<typeof joinRoomInputSchema>;
export type RoomIdInput = z.infer<typeof roomIdInputSchema>;
export type UpdateRoomSettingsInput = z.infer<typeof updateRoomSettingsInputSchema>;
export type CastVoteInput = z.infer<typeof castVoteInputSchema>;
