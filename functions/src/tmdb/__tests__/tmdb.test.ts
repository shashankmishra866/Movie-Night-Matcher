import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { TtlCache } from '../cache.js';
import { buildTmdbUrl, fetchTmdbJson, mapTmdbStatusToHttpsError } from '../client.js';
import { resolveTmdbRuntimeMode } from '../config.js';
import {
  getFixtureDiscoverMovies,
  getFixtureMovieDetails,
  getFixtureMovieList,
  getFixtureSearchMovies,
  getFixtureTrendingMovies,
} from '../fixtures.js';
import { normalizeMovieDetails, normalizeMovieSummary } from '../normalizer.js';
import { UserRateLimiter } from '../rateLimit.js';
import {
  discoverMoviesInputSchema,
  getMovieListInputSchema,
  getTrendingMoviesInputSchema,
  searchMoviesInputSchema,
} from '../schemas.js';

describe('tmdb schemas', () => {
  it('clamps page bounds and rejects invalid search queries', () => {
    assert.equal(getTrendingMoviesInputSchema.parse({}).page, 1);
    assert.equal(getTrendingMoviesInputSchema.safeParse({ page: 501 }).success, false);
    assert.equal(searchMoviesInputSchema.safeParse({ query: 'a' }).success, false);
    assert.equal(searchMoviesInputSchema.safeParse({ query: '  dune  ' }).success, true);
  });

  it('validates movie list categories and bounds', () => {
    const ok = getMovieListInputSchema.safeParse({ category: 'top_rated', page: 2 });
    assert.equal(ok.success, true);
    assert.equal(getMovieListInputSchema.safeParse({ category: 'unknown' }).success, false);
    assert.equal(getMovieListInputSchema.safeParse({ category: 'popular', page: 501 }).success, false);
  });

  it('validates discover filters and bounds genreIds', () => {
    const ok = discoverMoviesInputSchema.safeParse({
      page: 2,
      genreIds: [28, 878],
      minRating: 7.5,
      year: 2024,
    });
    assert.equal(ok.success, true);

    const tooMany = discoverMoviesInputSchema.safeParse({
      genreIds: [1, 2, 3, 4, 5, 6],
    });
    assert.equal(tooMany.success, false);
  });
});

describe('tmdb cache', () => {
  it('returns cached entries until TTL expires and evicts oldest entry', () => {
    const cache = new TtlCache<string>(2);
    cache.set('a', 'one', 1000, 0);
    cache.set('b', 'two', 1000, 0);
    assert.equal(cache.get('a', 500), 'one');
    // Setting 'c' evicts 'b' because 'a' was just refreshed.
    cache.set('c', 'three', 1000, 600);
    assert.equal(cache.get('b', 700), undefined);
    assert.equal(cache.get('a', 700), 'one');
    assert.equal(cache.get('a', 1500), undefined);
  });
});

describe('tmdb normalizer', () => {
  it('normalizes summary fields and builds CDN image URLs', () => {
    const normalized = normalizeMovieSummary({
      id: 42,
      title: 'Test Film',
      overview: '  Great overview  ',
      poster_path: '/poster.jpg',
      backdrop_path: '/backdrop.jpg',
      release_date: '2024-08-19',
      vote_average: 7.84,
      vote_count: 500,
      genre_ids: [18],
      original_language: 'en',
    });

    assert.equal(normalized.posterUrl, 'https://image.tmdb.org/t/p/w500/poster.jpg');
    assert.equal(normalized.backdropUrl, 'https://image.tmdb.org/t/p/w1280/backdrop.jpg');
    assert.equal(normalized.releaseYear, 2024);
    assert.equal(normalized.voteAverage, 7.8);
    assert.equal(normalized.overview, 'Great overview');
  });

  it('extracts director, top cast order, and official YouTube trailer', () => {
    const details = normalizeMovieDetails({
      id: 7,
      title: 'Detail Movie',
      overview: 'Plot',
      poster_path: null,
      backdrop_path: null,
      release_date: null,
      vote_average: 8.2,
      vote_count: 90,
      genres: [{ id: 878, name: 'Sci-Fi' }],
      original_language: 'en',
      tagline: '  Tagline  ',
      runtime: 120,
      credits: {
        crew: [{ id: 1, name: 'Jane Director', job: 'Director' }],
        cast: [
          { id: 2, name: 'Second Actor', character: 'B', order: 2 },
          { id: 3, name: 'Lead Actor', character: 'A', order: 0 },
        ],
      },
      videos: {
        results: [
          { site: 'YouTube', type: 'Trailer', key: 'unofficial1', official: false },
          { site: 'YouTube', type: 'Trailer', key: 'official2', official: true },
        ],
      },
    });

    assert.equal(details.director, 'Jane Director');
    assert.equal(details.cast[0]?.name, 'Lead Actor');
    assert.equal(details.trailerYoutubeKey, 'official2');
    assert.equal(details.posterUrl, null);
    assert.equal(details.tagline, 'Tagline');
  });
});

describe('tmdb client & runtime mode', () => {
  it('builds URLs with language and omits undefined params', () => {
    const url = buildTmdbUrl('/discover/movie', { page: 2, with_genres: undefined });
    assert.equal(url, 'https://api.themoviedb.org/3/discover/movie?language=en-US&page=2');
  });

  it('maps TMDB HTTP errors to HttpsError codes', () => {
    assert.equal(mapTmdbStatusToHttpsError(401).code, 'failed-precondition');
    assert.equal(mapTmdbStatusToHttpsError(404).code, 'not-found');
    assert.equal(mapTmdbStatusToHttpsError(429).code, 'resource-exhausted');
    assert.equal(mapTmdbStatusToHttpsError(503).code, 'unavailable');
  });

  it('sends bearer header and never leaks token on failure', async () => {
    const secretToken = 'super-secret-tmdb-token';
    let capturedAuth = '';

    await assert.rejects(
      () =>
        fetchTmdbJson({
          path: '/trending/movie/week',
          token: secretToken,
          fetchImpl: async (_url, init) => {
            const headers = init.headers as Record<string, string>;
            capturedAuth = headers.Authorization ?? '';
            return new Response('Unauthorized', { status: 401 });
          },
        }),
      (error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        assert.equal(message.includes(secretToken), false);
        return true;
      },
    );

    assert.equal(capturedAuth, `Bearer ${secretToken}`);
  });

  it('uses fixtures only inside emulator when token is placeholder or unset', () => {
    const origEmulator = process.env.FUNCTIONS_EMULATOR;
    const origFixtures = process.env.TMDB_USE_FIXTURES;
    try {
      process.env.FUNCTIONS_EMULATOR = 'true';
      delete process.env.TMDB_USE_FIXTURES;
      assert.equal(resolveTmdbRuntimeMode('your_tmdb_v4_read_access_token_here').useFixtures, true);
      assert.equal(resolveTmdbRuntimeMode('real-token-value').useFixtures, false);

      process.env.FUNCTIONS_EMULATOR = 'false';
      assert.equal(resolveTmdbRuntimeMode(undefined).useFixtures, false);
      assert.equal(resolveTmdbRuntimeMode(undefined).token, null);
    } finally {
      process.env.FUNCTIONS_EMULATOR = origEmulator;
      process.env.TMDB_USE_FIXTURES = origFixtures;
    }
  });
});

describe('tmdb rate limiter & fixtures', () => {
  it('enforces per-UID sliding window limit', () => {
    const limiter = new UserRateLimiter(2, 1000);
    limiter.consume('u1', 0);
    limiter.consume('u1', 100);
    assert.throws(() => limiter.consume('u1', 200));
    limiter.consume('u1', 1200);
  });

  it('paginates, filters, searches, and loads details from offline fixtures', () => {
    const page1 = getFixtureTrendingMovies('week', 1);
    const page2 = getFixtureTrendingMovies('week', 2);
    assert.equal(page1.source, 'fixture');
    assert.equal(page1.results.length, 6);
    assert.equal(page2.results.length, 6);

    const sciFi = getFixtureDiscoverMovies({
      page: 1,
      genreIds: [878],
      minRating: 8,
      sortBy: 'vote_average.desc',
    });
    assert.equal(sciFi.results[0]?.title, 'Orbital Horizon');

    const searched = getFixtureSearchMovies({ query: 'ramen', page: 1 });
    assert.equal(searched.results.length, 1);
    assert.equal(searched.results[0]?.title, 'Midnight Ramen Club');

    const detail = getFixtureMovieDetails(900001);
    assert.equal(detail.director, 'Nadia Chen');

    const topRated = getFixtureMovieList('top_rated', 1);
    assert.equal(topRated.source, 'fixture');
    assert.equal(topRated.results[0]?.title, 'Orbital Horizon');

    const upcoming = getFixtureMovieList('upcoming', 1);
    assert.ok(upcoming.results.every((movie) => (movie.releaseYear ?? 0) >= 2024));

    const nowPlaying = getFixtureMovieList('now_playing', 1);
    assert.equal(nowPlaying.results.length, 6);

    const popular = getFixtureMovieList('popular', 1);
    assert.equal(popular.results.length, 6);
  });
});
