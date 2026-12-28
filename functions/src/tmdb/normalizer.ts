import {
  TMDB_BACKDROP_SIZE,
  TMDB_IMAGE_BASE_URL,
  TMDB_MAX_CAST_MEMBERS,
  TMDB_MAX_PAGE,
  TMDB_POSTER_SIZE,
  TMDB_PROFILE_SIZE,
} from './config.js';
import type {
  TmdbMovieDetailsPayload,
  TmdbMovieSummaryPayload,
  TmdbPaginatedMoviesPayload,
} from './schemas.js';
import type { CastMember, MovieDataSource, MovieDetails, MovieSummary, PaginatedMovies } from './types.js';

export function buildTmdbImageUrl(path: string | null | undefined, size: string): string | null {
  if (!path || !path.startsWith('/')) {
    return null;
  }
  return `${TMDB_IMAGE_BASE_URL}/${size}${path}`;
}

export function extractReleaseYear(releaseDate: string | null | undefined): number | null {
  if (!releaseDate || releaseDate.length < 4) {
    return null;
  }
  const year = Number.parseInt(releaseDate.slice(0, 4), 10);
  return Number.isInteger(year) && year >= 1888 ? year : null;
}

function roundRating(value: number): number {
  return Math.round(value * 10) / 10;
}

export function normalizeMovieSummary(raw: TmdbMovieSummaryPayload): MovieSummary {
  const releaseDate = raw.release_date && raw.release_date.trim().length > 0 ? raw.release_date : null;
  const posterPath = raw.poster_path ?? null;

  return {
    id: raw.id,
    title: raw.title ?? raw.original_title ?? 'Untitled',
    overview: raw.overview.trim(),
    posterPath,
    posterUrl: buildTmdbImageUrl(posterPath, TMDB_POSTER_SIZE),
    backdropUrl: buildTmdbImageUrl(raw.backdrop_path, TMDB_BACKDROP_SIZE),
    releaseDate,
    releaseYear: extractReleaseYear(releaseDate),
    voteAverage: roundRating(raw.vote_average),
    voteCount: raw.vote_count,
    genreIds: raw.genre_ids,
    originalLanguage: raw.original_language,
  };
}

export function normalizePaginatedMovies(
  raw: TmdbPaginatedMoviesPayload,
  source: MovieDataSource,
): PaginatedMovies {
  return {
    page: Math.min(raw.page, TMDB_MAX_PAGE),
    totalPages: Math.min(raw.total_pages, TMDB_MAX_PAGE),
    totalResults: raw.total_results,
    results: raw.results.map(normalizeMovieSummary),
    source,
  };
}

function selectOfficialYoutubeTrailerKey(raw: TmdbMovieDetailsPayload): string | null {
  const videos = raw.videos?.results ?? [];
  const youtubeTrailers = videos.filter(
    (video) => video.site === 'YouTube' && video.type === 'Trailer' && video.key.trim().length > 0,
  );
  const official = youtubeTrailers.find((video) => video.official === true);
  return official?.key ?? youtubeTrailers[0]?.key ?? null;
}

export function normalizeMovieDetails(raw: TmdbMovieDetailsPayload): MovieDetails {
  const releaseDate = raw.release_date && raw.release_date.trim().length > 0 ? raw.release_date : null;
  const posterPath = raw.poster_path ?? null;
  const director =
    raw.credits?.crew.find((member) => member.job === 'Director')?.name ?? null;
  const cast: CastMember[] = (raw.credits?.cast ?? [])
    .slice()
    .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
    .slice(0, TMDB_MAX_CAST_MEMBERS)
    .map((member) => ({
      id: member.id,
      name: member.name,
      character: member.character,
      profileUrl: buildTmdbImageUrl(member.profile_path, TMDB_PROFILE_SIZE),
    }));

  return {
    id: raw.id,
    title: raw.title ?? raw.original_title ?? 'Untitled',
    overview: raw.overview.trim(),
    posterPath,
    posterUrl: buildTmdbImageUrl(posterPath, TMDB_POSTER_SIZE),
    backdropUrl: buildTmdbImageUrl(raw.backdrop_path, TMDB_BACKDROP_SIZE),
    releaseDate,
    releaseYear: extractReleaseYear(releaseDate),
    voteAverage: roundRating(raw.vote_average),
    voteCount: raw.vote_count,
    genreIds: raw.genres.map((genre) => genre.id),
    originalLanguage: raw.original_language,
    tagline: raw.tagline && raw.tagline.trim().length > 0 ? raw.tagline.trim() : null,
    runtimeMinutes: typeof raw.runtime === 'number' && raw.runtime > 0 ? raw.runtime : null,
    status: raw.status ?? null,
    genres: raw.genres,
    director,
    cast,
    trailerYoutubeKey: selectOfficialYoutubeTrailerKey(raw),
    imdbId: raw.imdb_id ?? null,
  };
}
