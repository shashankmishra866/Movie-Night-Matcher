import { onCall, type CallableRequest } from 'firebase-functions/v2/https';

import type { VerifiedRequestAuth } from '../lib/types.js';
import { tmdbApiToken } from './config.js';
import {
  buildDiscoverWithGenresParam,
  handleTmdbDiscoverMovies,
  handleTmdbGetGenres,
  handleTmdbGetMovieDetails,
  handleTmdbGetMovieList,
  handleTmdbGetTrendingMovies,
  handleTmdbSearchMovies,
} from './handlers.js';
import type { GenresResponse, MovieDetailsResponse, PaginatedMovies } from './types.js';

export { buildDiscoverWithGenresParam };

function toAuth(request: CallableRequest<unknown>): VerifiedRequestAuth | null {
  if (!request.auth?.uid) {
    return null;
  }
  return {
    uid: request.auth.uid,
    isAnonymous: request.auth.token.firebase?.sign_in_provider === 'anonymous',
    name: typeof request.auth.token.name === 'string' ? request.auth.token.name : null,
  };
}

const CALLABLE_OPTIONS = {
  secrets: [tmdbApiToken],
  maxInstances: 5,
};

export const tmdbGetGenres = onCall(CALLABLE_OPTIONS, (request): Promise<GenresResponse> => {
  return handleTmdbGetGenres(toAuth(request), request.data, tmdbApiToken.value());
});

export const tmdbGetMovieList = onCall(CALLABLE_OPTIONS, (request): Promise<PaginatedMovies> => {
  return handleTmdbGetMovieList(toAuth(request), request.data, tmdbApiToken.value());
});

export const tmdbGetTrendingMovies = onCall(
  CALLABLE_OPTIONS,
  (request): Promise<PaginatedMovies> => {
    return handleTmdbGetTrendingMovies(toAuth(request), request.data, tmdbApiToken.value());
  },
);

export const tmdbDiscoverMovies = onCall(
  CALLABLE_OPTIONS,
  (request): Promise<PaginatedMovies> => {
    return handleTmdbDiscoverMovies(toAuth(request), request.data, tmdbApiToken.value());
  },
);

export const tmdbSearchMovies = onCall(CALLABLE_OPTIONS, (request): Promise<PaginatedMovies> => {
  return handleTmdbSearchMovies(toAuth(request), request.data, tmdbApiToken.value());
});

export const tmdbGetMovieDetails = onCall(
  CALLABLE_OPTIONS,
  (request): Promise<MovieDetailsResponse> => {
    return handleTmdbGetMovieDetails(toAuth(request), request.data, tmdbApiToken.value());
  },
);
