import { z } from 'zod';

import { TMDB_DEFAULT_REGION, TMDB_MAX_PAGE } from './config.js';

export const discoverSortOptionSchema = z.enum([
  'popularity.desc',
  'vote_average.desc',
  'primary_release_date.desc',
]);

export const movieListCategorySchema = z.enum([
  'trending',
  'popular',
  'top_rated',
  'now_playing',
  'upcoming',
]);

const pageSchema = z.number().int().min(1).max(TMDB_MAX_PAGE).default(1);
const yearSchema = z.number().int().min(1888).max(2035);
export const regionSchema = z
  .string()
  .trim()
  .regex(/^[A-Z]{2}$/, 'Region must be a 2-letter uppercase ISO code.')
  .optional();

export const getMovieListInputSchema = z.object({
  category: movieListCategorySchema,
  page: pageSchema,
  region: regionSchema,
});

export const getTrendingMoviesInputSchema = z.object({
  timeWindow: z.enum(['day', 'week']).default('week'),
  page: pageSchema,
});

export const discoverMoviesInputSchema = z.object({
  page: pageSchema,
  genreIds: z.array(z.number().int().positive()).max(5).optional(),
  year: yearSchema.optional(),
  minRating: z.number().min(0).max(10).optional(),
  sortBy: discoverSortOptionSchema.default('popularity.desc'),
  region: regionSchema,
});

export const searchMoviesInputSchema = z.object({
  query: z.string().trim().min(2, 'Search query must be at least 2 characters.').max(100),
  page: pageSchema,
  year: yearSchema.optional(),
  region: regionSchema,
});

export const getMovieDetailsInputSchema = z.object({
  movieId: z.number().int().positive(),
  region: regionSchema.default(TMDB_DEFAULT_REGION),
});

// --- Upstream TMDB response schemas ---

export const tmdbGenreSchema = z.object({
  id: z.number().int(),
  name: z.string(),
});

export const tmdbGenresPayloadSchema = z.object({
  genres: z.array(tmdbGenreSchema),
});

export const tmdbMovieSummarySchema = z.object({
  id: z.number().int(),
  title: z.string().optional(),
  original_title: z.string().optional(),
  overview: z.string().optional().default(''),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  release_date: z.string().nullable().optional(),
  vote_average: z.number().optional().default(0),
  vote_count: z.number().int().optional().default(0),
  genre_ids: z.array(z.number().int()).optional().default([]),
  original_language: z.string().optional().default('en'),
});

export const tmdbPaginatedMoviesPayloadSchema = z.object({
  page: z.number().int().min(1),
  total_pages: z.number().int().min(0),
  total_results: z.number().int().min(0),
  results: z.array(tmdbMovieSummarySchema),
});

const tmdbCastMemberSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  character: z.string().optional().default(''),
  profile_path: z.string().nullable().optional(),
  order: z.number().int().optional(),
});

const tmdbCrewMemberSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  job: z.string().optional().default(''),
});

const tmdbVideoSchema = z.object({
  site: z.string(),
  type: z.string(),
  key: z.string(),
  official: z.boolean().optional(),
});

export const tmdbWatchProviderEntrySchema = z.object({
  provider_id: z.number().int(),
  provider_name: z.string(),
  logo_path: z.string().nullable().optional(),
  display_priority: z.number().int().optional(),
});

export const tmdbCountryWatchProvidersSchema = z.object({
  link: z.string().nullable().optional(),
  flatrate: z.array(tmdbWatchProviderEntrySchema).optional().default([]),
  rent: z.array(tmdbWatchProviderEntrySchema).optional().default([]),
  buy: z.array(tmdbWatchProviderEntrySchema).optional().default([]),
});

export const tmdbMovieDetailsPayloadSchema = z.object({
  id: z.number().int(),
  title: z.string().optional(),
  original_title: z.string().optional(),
  overview: z.string().optional().default(''),
  poster_path: z.string().nullable().optional(),
  backdrop_path: z.string().nullable().optional(),
  release_date: z.string().nullable().optional(),
  vote_average: z.number().optional().default(0),
  vote_count: z.number().int().optional().default(0),
  genres: z.array(tmdbGenreSchema).optional().default([]),
  original_language: z.string().optional().default('en'),
  tagline: z.string().nullable().optional(),
  runtime: z.number().int().nullable().optional(),
  status: z.string().nullable().optional(),
  imdb_id: z.string().nullable().optional(),
  credits: z
    .object({
      cast: z.array(tmdbCastMemberSchema).optional().default([]),
      crew: z.array(tmdbCrewMemberSchema).optional().default([]),
    })
    .optional(),
  videos: z
    .object({
      results: z.array(tmdbVideoSchema).optional().default([]),
    })
    .optional(),
  'watch/providers': z
    .object({
      results: z.record(z.string(), tmdbCountryWatchProvidersSchema).optional().default({}),
    })
    .optional(),
  recommendations: z
    .object({
      results: z.array(tmdbMovieSummarySchema).optional().default([]),
    })
    .optional(),
});

export type GetMovieListInput = z.infer<typeof getMovieListInputSchema>;
export type GetTrendingMoviesInput = z.infer<typeof getTrendingMoviesInputSchema>;
export type DiscoverMoviesInput = z.infer<typeof discoverMoviesInputSchema>;
export type SearchMoviesInput = z.infer<typeof searchMoviesInputSchema>;
export type GetMovieDetailsInput = z.infer<typeof getMovieDetailsInputSchema>;
export type TmdbMovieSummaryPayload = z.infer<typeof tmdbMovieSummarySchema>;
export type TmdbPaginatedMoviesPayload = z.infer<typeof tmdbPaginatedMoviesPayloadSchema>;
export type TmdbMovieDetailsPayload = z.infer<typeof tmdbMovieDetailsPayloadSchema>;
