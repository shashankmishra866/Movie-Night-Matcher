import { z } from 'zod';

import {
  PROFILE_DEFAULT_REGION,
  PROFILE_MAX_FAVORITE_GENRES,
  PROFILE_MAX_RATING,
  PROFILE_MIN_RATING,
} from './types';

export const preferredRegionSchema = z
  .string()
  .trim()
  .regex(/^[A-Z]{2}$/, 'Region must be a 2-letter uppercase ISO code.')
  .default(PROFILE_DEFAULT_REGION);

export const favoriteGenreIdsSchema = z
  .array(z.number().int().positive())
  .max(PROFILE_MAX_FAVORITE_GENRES, `Choose up to ${PROFILE_MAX_FAVORITE_GENRES} favorite genres.`)
  .default([]);

export const movieIdSchema = z.number().int().positive();

const safeHttpUrlOrNullSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => /^https?:\/\//i.test(val), 'URL must use http or https.')
  .nullable()
  .optional()
  .default(null);

export const savedMovieMetadataSchema = z.object({
  title: z.string().trim().min(1).max(200),
  posterPath: z.string().trim().max(200).nullable().optional().default(null),
  posterUrl: safeHttpUrlOrNullSchema,
  releaseYear: z.number().int().min(1888).max(2035).nullable().optional().default(null),
  voteAverage: z.number().min(0).max(10).optional().default(0),
  genreIds: z.array(z.number().int().positive()).max(10).optional().default([]),
});

export const savePreferencesInputSchema = z.object({
  favoriteGenreIds: favoriteGenreIdsSchema,
  preferredRegion: preferredRegionSchema,
});

export const savePreferencesResultSchema = z.object({
  favoriteGenreIds: z.array(z.number().int().positive()),
  preferredRegion: z.string().regex(/^[A-Z]{2}$/),
  unchanged: z.boolean(),
});

export const toggleWatchlistInputSchema = z.object({
  movieId: movieIdSchema,
  movie: savedMovieMetadataSchema.optional(),
});

export const toggleWatchlistResultSchema = z.object({
  movieId: movieIdSchema,
  inWatchlist: z.boolean(),
});

export const watchedRatingSchema = z
  .number()
  .int()
  .min(PROFILE_MIN_RATING)
  .max(PROFILE_MAX_RATING)
  .nullable()
  .optional()
  .default(null);

export const markWatchedInputSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('set'),
    movieId: movieIdSchema,
    movie: savedMovieMetadataSchema,
    rating: watchedRatingSchema,
  }),
  z.object({
    action: z.literal('remove'),
    movieId: movieIdSchema,
  }),
]);

export const markWatchedResultSchema = z.object({
  movieId: movieIdSchema,
  watched: z.boolean(),
  rating: z.number().int().min(PROFILE_MIN_RATING).max(PROFILE_MAX_RATING).nullable(),
});
