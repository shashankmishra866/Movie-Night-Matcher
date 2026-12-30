export type DiscoverSortOption =
  'popularity.desc' | 'vote_average.desc' | 'primary_release_date.desc';

export type MovieListCategory = 'trending' | 'popular' | 'top_rated' | 'now_playing' | 'upcoming';

export type MovieDataSource = 'tmdb' | 'cache' | 'fixture';

export type FeedMode = 'trending' | 'discover' | 'search';

export const DEFAULT_DISCOVERY_REGION = 'IN';

export function normalizeDiscoveryRegion(region?: string | null): string {
  const trimmed = region?.trim().toUpperCase();
  return trimmed && /^[A-Z]{2}$/.test(trimmed) ? trimmed : DEFAULT_DISCOVERY_REGION;
}

export const MOVIE_LIST_SECTIONS: readonly {
  category: MovieListCategory;
  title: string;
}[] = [
  { category: 'trending', title: 'Trending This Week' },
  { category: 'now_playing', title: 'Now Playing' },
  { category: 'popular', title: 'Popular Right Now' },
  { category: 'top_rated', title: 'Top Rated' },
  { category: 'upcoming', title: 'Coming Soon' },
];

export interface Genre {
  id: number;
  name: string;
}

export interface MovieSummary {
  id: number;
  title: string;
  overview: string;
  posterPath: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string | null;
  releaseYear: number | null;
  voteAverage: number;
  voteCount: number;
  genreIds: number[];
  originalLanguage: string;
}

export interface CastMember {
  id: number;
  name: string;
  character: string;
  profileUrl: string | null;
}

export interface WatchProvider {
  providerId: number;
  providerName: string;
  logoUrl: string | null;
}

export interface MovieWatchProviders {
  region: string;
  link: string | null;
  flatrate: WatchProvider[];
  rent: WatchProvider[];
  buy: WatchProvider[];
}

export interface MovieDetails extends MovieSummary {
  tagline: string | null;
  runtimeMinutes: number | null;
  status: string | null;
  genres: Genre[];
  director: string | null;
  cast: CastMember[];
  trailerYoutubeKey: string | null;
  imdbId: string | null;
  watchProviders: MovieWatchProviders;
  recommendations: MovieSummary[];
}

export interface PaginatedMovies {
  page: number;
  totalPages: number;
  totalResults: number;
  results: MovieSummary[];
  source: MovieDataSource;
}

export interface GenresResponse {
  genres: Genre[];
  source: MovieDataSource;
}

export interface MovieDetailsResponse {
  movie: MovieDetails;
  source: MovieDataSource;
}

export interface MovieFilters {
  genreIds: number[];
  year: number | null;
  minRating: number | null;
  sortBy: DiscoverSortOption;
}
