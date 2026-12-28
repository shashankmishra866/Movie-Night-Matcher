import { z } from 'zod';

const movieDataSourceSchema = z.enum(['tmdb', 'cache', 'fixture']);

export const genreSchema = z.object({
  id: z.number().int(),
  name: z.string(),
});

export const movieSummarySchema = z.object({
  id: z.number().int(),
  title: z.string(),
  overview: z.string(),
  posterPath: z.string().nullable(),
  posterUrl: z.string().nullable(),
  backdropUrl: z.string().nullable(),
  releaseDate: z.string().nullable(),
  releaseYear: z.number().int().nullable(),
  voteAverage: z.number(),
  voteCount: z.number().int(),
  genreIds: z.array(z.number().int()),
  originalLanguage: z.string(),
});

export const castMemberSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  character: z.string(),
  profileUrl: z.string().nullable(),
});

export const movieDetailsSchema = movieSummarySchema.extend({
  tagline: z.string().nullable(),
  runtimeMinutes: z.number().int().nullable(),
  status: z.string().nullable(),
  genres: z.array(genreSchema),
  director: z.string().nullable(),
  cast: z.array(castMemberSchema),
  trailerYoutubeKey: z.string().nullable(),
  imdbId: z.string().nullable(),
});

export const paginatedMoviesSchema = z.object({
  page: z.number().int().min(1),
  totalPages: z.number().int().min(0),
  totalResults: z.number().int().min(0),
  results: z.array(movieSummarySchema),
  source: movieDataSourceSchema,
});

export const genresResponseSchema = z.object({
  genres: z.array(genreSchema),
  source: movieDataSourceSchema,
});

export const movieDetailsResponseSchema = z.object({
  movie: movieDetailsSchema,
  source: movieDataSourceSchema,
});
