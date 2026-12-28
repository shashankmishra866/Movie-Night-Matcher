import { HttpsError } from 'firebase-functions/v2/https';

import type { DiscoverMoviesInput, SearchMoviesInput } from './schemas.js';
import type {
  Genre,
  MovieDetails,
  MovieListCategory,
  MovieSummary,
  PaginatedMovies,
} from './types.js';

/**
 * Deterministic offline fixture catalog for local emulator development and tests
 * when no real TMDB_API_TOKEN is configured.
 *
 * Uses null poster/backdrop URLs so images render cleanly with MovieCard's
 * built-in cinema placeholder and zero external network dependency.
 */
export const FIXTURE_GENRES: Genre[] = [
  { id: 28, name: 'Action' },
  { id: 12, name: 'Adventure' },
  { id: 16, name: 'Animation' },
  { id: 35, name: 'Comedy' },
  { id: 80, name: 'Crime' },
  { id: 18, name: 'Drama' },
  { id: 14, name: 'Fantasy' },
  { id: 27, name: 'Horror' },
  { id: 9648, name: 'Mystery' },
  { id: 10749, name: 'Romance' },
  { id: 878, name: 'Sci-Fi' },
  { id: 53, name: 'Thriller' },
];

const FIXTURE_MOVIES: MovieDetails[] = [
  {
    id: 900001,
    title: 'Orbital Horizon',
    overview:
      'A salvage crew intercepts a drifting research vessel near Europa and discovers a message sent from twenty years in the future.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2025-11-14',
    releaseYear: 2025,
    voteAverage: 8.6,
    voteCount: 4210,
    genreIds: [878, 53, 18],
    originalLanguage: 'en',
    tagline: 'Some signals should never be answered.',
    runtimeMinutes: 134,
    status: 'Released',
    genres: [
      { id: 878, name: 'Sci-Fi' },
      { id: 53, name: 'Thriller' },
      { id: 18, name: 'Drama' },
    ],
    director: 'Nadia Chen',
    cast: [
      { id: 101, name: 'Maya Lin', character: 'Commander Rhea Sato', profileUrl: null },
      { id: 102, name: 'Daniel Brooks', character: 'Dr. Julian Mercer', profileUrl: null },
      { id: 103, name: 'Priya Nair', character: 'Engineer Kavya Rao', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900002,
    title: 'Midnight Ramen Club',
    overview:
      'Three burnt-out neighbors in Osaka accidentally turn a tiny late-night noodle counter into the city’s most chaotic supper club.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2024-06-21',
    releaseYear: 2024,
    voteAverage: 8.1,
    voteCount: 1980,
    genreIds: [35, 18],
    originalLanguage: 'ja',
    tagline: 'Hot broth, bad advice, great company.',
    runtimeMinutes: 109,
    status: 'Released',
    genres: [
      { id: 35, name: 'Comedy' },
      { id: 18, name: 'Drama' },
    ],
    director: 'Haruto Sato',
    cast: [
      { id: 104, name: 'Kenji Mori', character: 'Taro', profileUrl: null },
      { id: 105, name: 'Hana Kimura', character: 'Mina', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900003,
    title: 'Velvet Alibi',
    overview:
      'An insomniac jazz pianist is hired to play a single rooftop set in Lisbon — and becomes the only witness to an impossible art heist.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2025-03-07',
    releaseYear: 2025,
    voteAverage: 7.8,
    voteCount: 1640,
    genreIds: [80, 9648, 53],
    originalLanguage: 'en',
    tagline: 'Every note hides a motive.',
    runtimeMinutes: 118,
    status: 'Released',
    genres: [
      { id: 80, name: 'Crime' },
      { id: 9648, name: 'Mystery' },
      { id: 53, name: 'Thriller' },
    ],
    director: 'Tomas Ferreira',
    cast: [
      { id: 106, name: 'Mateo Silva', character: 'Leo Duarte', profileUrl: null },
      { id: 107, name: 'Clara Vance', character: 'Inspector Helena', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900004,
    title: 'Cloudskippers',
    overview:
      'A young cartographer and her clockwork fox race sky-pirates across floating archipelagos to map a storm that refuses to stay still.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2024-11-22',
    releaseYear: 2024,
    voteAverage: 8.4,
    voteCount: 3120,
    genreIds: [16, 12, 14],
    originalLanguage: 'en',
    tagline: 'Chart the sky before it moves.',
    runtimeMinutes: 102,
    status: 'Released',
    genres: [
      { id: 16, name: 'Animation' },
      { id: 12, name: 'Adventure' },
      { id: 14, name: 'Fantasy' },
    ],
    director: 'Sofia Alvarez',
    cast: [
      { id: 108, name: 'Emma Patel', character: 'Wren (voice)', profileUrl: null },
      { id: 109, name: 'Leo Park', character: 'Captain Rook (voice)', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900005,
    title: 'The Quiet Projectionist',
    overview:
      'As a historic single-screen cinema prepares for its final weekend, its projectionist uncovers an unmarked reel from 1962.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2023-10-13',
    releaseYear: 2023,
    voteAverage: 7.9,
    voteCount: 1125,
    genreIds: [18, 9648, 10749],
    originalLanguage: 'en',
    tagline: 'Every film remembers its audience.',
    runtimeMinutes: 121,
    status: 'Released',
    genres: [
      { id: 18, name: 'Drama' },
      { id: 9648, name: 'Mystery' },
      { id: 10749, name: 'Romance' },
    ],
    director: 'Arthur Bell',
    cast: [
      { id: 110, name: 'Simon Grant', character: 'Walter', profileUrl: null },
      { id: 111, name: 'Zoe Mercer', character: 'Nora', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900006,
    title: 'Redline Express',
    overview:
      'Two rival couriers locked aboard a runaway maglev train have ninety minutes to disarm a stolen prototype before the border crossing.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2025-07-18',
    releaseYear: 2025,
    voteAverage: 7.4,
    voteCount: 2890,
    genreIds: [28, 53],
    originalLanguage: 'en',
    tagline: 'No stops. No brakes. No second chance.',
    runtimeMinutes: 112,
    status: 'Released',
    genres: [
      { id: 28, name: 'Action' },
      { id: 53, name: 'Thriller' },
    ],
    director: 'Marcus Reid',
    cast: [
      { id: 112, name: 'Devon Cole', character: 'Jax', profileUrl: null },
      { id: 113, name: 'Aisha Khan', character: 'Sana', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900007,
    title: 'Hollow Lantern',
    overview:
      'Four friends restoring an abandoned lighthouse on the Maine coast realize the foghorn sounds only when someone goes missing.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2024-10-04',
    releaseYear: 2024,
    voteAverage: 6.9,
    voteCount: 1540,
    genreIds: [27, 9648, 53],
    originalLanguage: 'en',
    tagline: 'Keep the light burning.',
    runtimeMinutes: 98,
    status: 'Released',
    genres: [
      { id: 27, name: 'Horror' },
      { id: 9648, name: 'Mystery' },
      { id: 53, name: 'Thriller' },
    ],
    director: 'Iris Novak',
    cast: [
      { id: 114, name: 'Hannah Walsh', character: 'Tessa', profileUrl: null },
      { id: 115, name: 'Owen Diaz', character: 'Caleb', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900008,
    title: 'Paper Planes Over Lisbon',
    overview:
      'Two architects stuck renovating opposing sides of the same courtyard start trading critiques — and love letters — folded into paper planes.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2023-05-12',
    releaseYear: 2023,
    voteAverage: 7.5,
    voteCount: 980,
    genreIds: [10749, 35],
    originalLanguage: 'en',
    tagline: 'Love is rarely built to plan.',
    runtimeMinutes: 104,
    status: 'Released',
    genres: [
      { id: 10749, name: 'Romance' },
      { id: 35, name: 'Comedy' },
    ],
    director: 'Ines Costa',
    cast: [
      { id: 116, name: 'Lucas Meyer', character: 'Theo', profileUrl: null },
      { id: 117, name: 'Beatriz Ramos', character: 'Sofia', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900009,
    title: 'Ember & Iron',
    overview:
      'A disgraced blacksmith and a runaway royal guard must forge a truce to defend a mountain pass from an invading mechanical empire.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2024-04-19',
    releaseYear: 2024,
    voteAverage: 7.7,
    voteCount: 2210,
    genreIds: [28, 12, 14],
    originalLanguage: 'en',
    tagline: 'Tempered by fire. Bound by oath.',
    runtimeMinutes: 141,
    status: 'Released',
    genres: [
      { id: 28, name: 'Action' },
      { id: 12, name: 'Adventure' },
      { id: 14, name: 'Fantasy' },
    ],
    director: 'Rohan Mehta',
    cast: [
      { id: 118, name: 'Vikram Dev', character: 'Kael', profileUrl: null },
      { id: 119, name: 'Freya Lind', character: 'Lyra', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900010,
    title: 'Zero Proof',
    overview:
      'A retired forensic accountant takes one last bet with a rival detective to expose a cryptocurrency charity scheme in forty-eight hours.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2025-01-24',
    releaseYear: 2025,
    voteAverage: 7.2,
    voteCount: 1430,
    genreIds: [80, 53, 18],
    originalLanguage: 'en',
    tagline: 'Follow the missing decimal.',
    runtimeMinutes: 116,
    status: 'Released',
    genres: [
      { id: 80, name: 'Crime' },
      { id: 53, name: 'Thriller' },
      { id: 18, name: 'Drama' },
    ],
    director: 'Grace Okafor',
    cast: [
      { id: 120, name: 'David Mensah', character: 'Eli', profileUrl: null },
      { id: 121, name: 'Rachel Kim', character: 'Detective Park', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900011,
    title: 'Weekend at Sector 9',
    overview:
      'When a low-budget sci-fi convention accidentally opens a real wormhole, the volunteer staff must keep the guests entertained until Monday.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2023-08-11',
    releaseYear: 2023,
    voteAverage: 7.1,
    voteCount: 1860,
    genreIds: [35, 878, 12],
    originalLanguage: 'en',
    tagline: 'Cosplay just became canon.',
    runtimeMinutes: 97,
    status: 'Released',
    genres: [
      { id: 35, name: 'Comedy' },
      { id: 878, name: 'Sci-Fi' },
      { id: 12, name: 'Adventure' },
    ],
    director: 'Ben Harper',
    cast: [
      { id: 122, name: 'Samir Patel', character: 'Arjun', profileUrl: null },
      { id: 123, name: 'Tessa Green', character: 'Chloe', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
  {
    id: 900012,
    title: 'Glass Harbor',
    overview:
      'A marine biologist returns to her coastal hometown to map an underwater trench and confronts the disappearance her family never solved.',
    posterPath: null,
    posterUrl: null,
    backdropUrl: null,
    releaseDate: '2022-09-30',
    releaseYear: 2022,
    voteAverage: 8.2,
    voteCount: 2540,
    genreIds: [18, 9648, 12],
    originalLanguage: 'en',
    tagline: 'Some truths surface slowly.',
    runtimeMinutes: 127,
    status: 'Released',
    genres: [
      { id: 18, name: 'Drama' },
      { id: 9648, name: 'Mystery' },
      { id: 12, name: 'Adventure' },
    ],
    director: 'Claire Moreau',
    cast: [
      { id: 124, name: 'Nora Bennett', character: 'Dr. Mara Hayes', profileUrl: null },
      { id: 125, name: 'Jonah Ellis', character: 'Gabe', profileUrl: null },
    ],
    trailerYoutubeKey: null,
    imdbId: null,
  },
];

const FIXTURE_PAGE_SIZE = 6;

function toSummary(movie: MovieDetails): MovieSummary {
  const {
    tagline: _tagline,
    runtimeMinutes: _runtimeMinutes,
    status: _status,
    genres: _genres,
    director: _director,
    cast: _cast,
    trailerYoutubeKey: _trailerYoutubeKey,
    imdbId: _imdbId,
    ...summary
  } = movie;
  return summary;
}

function paginateSummaries(items: MovieDetails[], page: number): PaginatedMovies {
  const totalResults = items.length;
  const totalPages = totalResults === 0 ? 0 : Math.ceil(totalResults / FIXTURE_PAGE_SIZE);
  const start = (page - 1) * FIXTURE_PAGE_SIZE;
  const slice = items.slice(start, start + FIXTURE_PAGE_SIZE).map(toSummary);

  return {
    page,
    totalPages,
    totalResults,
    results: slice,
    source: 'fixture',
  };
}

export function getFixtureTrendingMovies(
  timeWindow: 'day' | 'week',
  page: number,
): PaginatedMovies {
  const ordered =
    timeWindow === 'day'
      ? [...FIXTURE_MOVIES].sort((a, b) => (b.releaseYear ?? 0) - (a.releaseYear ?? 0))
      : [...FIXTURE_MOVIES].sort((a, b) => b.voteCount - a.voteCount);
  return paginateSummaries(ordered, page);
}

export function getFixtureMovieList(
  category: MovieListCategory,
  page: number,
): PaginatedMovies {
  let ordered: MovieDetails[];
  switch (category) {
    case 'top_rated':
      ordered = [...FIXTURE_MOVIES].sort((a, b) => b.voteAverage - a.voteAverage);
      break;
    case 'now_playing':
      ordered = [...FIXTURE_MOVIES].sort((a, b) =>
        (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''),
      );
      break;
    case 'upcoming':
      ordered = [...FIXTURE_MOVIES]
        .filter((movie) => (movie.releaseYear ?? 0) >= 2024)
        .sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
      break;
    case 'popular':
      ordered = [...FIXTURE_MOVIES].sort(
        (a, b) => b.voteCount * b.voteAverage - a.voteCount * a.voteAverage,
      );
      break;
    case 'trending':
    default:
      ordered = [...FIXTURE_MOVIES].sort((a, b) => b.voteCount - a.voteCount);
      break;
  }
  return paginateSummaries(ordered, page);
}

export function getFixtureDiscoverMovies(input: DiscoverMoviesInput): PaginatedMovies {
  let filtered = [...FIXTURE_MOVIES];

  if (input.genreIds && input.genreIds.length > 0) {
    filtered = filtered.filter((movie) =>
      input.genreIds!.every((genreId) => movie.genreIds.includes(genreId)),
    );
  }
  if (input.year !== undefined) {
    filtered = filtered.filter((movie) => movie.releaseYear === input.year);
  }
  if (input.minRating !== undefined) {
    filtered = filtered.filter((movie) => movie.voteAverage >= input.minRating!);
  }

  switch (input.sortBy) {
    case 'vote_average.desc':
      filtered.sort((a, b) => b.voteAverage - a.voteAverage);
      break;
    case 'primary_release_date.desc':
      filtered.sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''));
      break;
    case 'popularity.desc':
    default:
      filtered.sort((a, b) => b.voteCount - a.voteCount);
      break;
  }

  return paginateSummaries(filtered, input.page);
}

export function getFixtureSearchMovies(input: SearchMoviesInput): PaginatedMovies {
  const term = input.query.trim().toLowerCase();
  const filtered = FIXTURE_MOVIES.filter((movie) => {
    const matchesText =
      movie.title.toLowerCase().includes(term) || movie.overview.toLowerCase().includes(term);
    const matchesYear = input.year === undefined || movie.releaseYear === input.year;
    return matchesText && matchesYear;
  });
  return paginateSummaries(filtered, input.page);
}

export function getAllFixtureMovieSummaries(): MovieSummary[] {
  return FIXTURE_MOVIES.map(toSummary);
}

export function getFixtureMovieDetails(movieId: number): MovieDetails {
  const match = FIXTURE_MOVIES.find((movie) => movie.id === movieId);
  if (!match) {
    throw new HttpsError('not-found', 'The requested movie could not be found.');
  }
  return match;
}
