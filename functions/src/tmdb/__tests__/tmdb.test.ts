import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildDiscoverCacheKey,
  buildMovieDetailsCacheKey,
  buildMovieListCacheKey,
  buildSearchCacheKey,
  buildTrendingCacheKey,
  TtlCache,
} from '../cache.js';
import { buildTmdbUrl, fetchTmdbJson, mapTmdbStatusToHttpsError } from '../client.js';
import { resolveTmdbRuntimeMode, TMDB_DEFAULT_REGION, TMDB_MAX_RECOMMENDATIONS } from '../config.js';
import {
  getFixtureDiscoverMovies,
  getFixtureMovieDetails,
  getFixtureMovieList,
  getFixtureSearchMovies,
  getFixtureTrendingMovies,
} from '../fixtures.js';
import { buildDiscoverWithGenresParam } from '../index.js';
import {
  normalizeMovieDetails,
  normalizeMovieSummary,
  normalizeWatchProviders,
} from '../normalizer.js';
import { UserRateLimiter } from '../rateLimit.js';
import {
  discoverMoviesInputSchema,
  getMovieDetailsInputSchema,
  getMovieListInputSchema,
  getTrendingMoviesInputSchema,
  searchMoviesInputSchema,
  tmdbMovieDetailsPayloadSchema,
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

  it('defaults movie details region to IN and rejects invalid regions', () => {
    const defaulted = getMovieDetailsInputSchema.parse({ movieId: 550 });
    assert.equal(defaulted.region, TMDB_DEFAULT_REGION);
    assert.equal(defaulted.region, 'IN');

    assert.equal(getMovieDetailsInputSchema.safeParse({ movieId: 550, region: 'US' }).success, true);
    assert.equal(getMovieDetailsInputSchema.safeParse({ movieId: 550, region: 'in' }).success, false);
    assert.equal(getMovieDetailsInputSchema.safeParse({ movieId: 550, region: 'IND' }).success, false);
    assert.equal(getMovieDetailsInputSchema.safeParse({ movieId: 550, region: '1A' }).success, false);
    assert.equal(getMovieDetailsInputSchema.safeParse({ movieId: 550, region: '' }).success, false);
  });

  it('parses watch/providers and recommendations payload safely', () => {
    const parsed = tmdbMovieDetailsPayloadSchema.safeParse({
      id: 42,
      title: 'Test',
      'watch/providers': {
        results: {
          IN: {
            link: 'https://www.themoviedb.org/movie/42/watch?locale=IN',
            flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/n.png', display_priority: 1 }],
          },
        },
      },
      recommendations: {
        results: [{ id: 99, title: 'Rec 1' }],
      },
    });
    assert.equal(parsed.success, true);
    assert.equal(parsed.data?.['watch/providers']?.results.IN?.rent.length, 0);
    assert.equal(parsed.data?.['watch/providers']?.results.IN?.buy.length, 0);
    assert.equal(parsed.data?.recommendations?.results.length, 1);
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

  it('unifies trending cache key and includes region in relevant keys', () => {
    assert.equal(buildMovieListCacheKey('trending', 1), buildTrendingCacheKey('week', 1));
    assert.equal(buildMovieListCacheKey('trending', 2, 'US'), buildTrendingCacheKey('week', 2));
    assert.equal(buildMovieListCacheKey('popular', 1), 'list:popular:1:IN');
    assert.equal(buildMovieListCacheKey('popular', 1, 'US'), 'list:popular:1:US');
    assert.notEqual(buildMovieListCacheKey('popular', 1, 'IN'), buildMovieListCacheKey('popular', 1, 'US'));

    assert.equal(buildMovieDetailsCacheKey(42), 'details:42:IN');
    assert.equal(buildMovieDetailsCacheKey(42, 'US'), 'details:42:US');
    assert.notEqual(buildMovieDetailsCacheKey(42, 'IN'), buildMovieDetailsCacheKey(42, 'US'));

    assert.equal(
      buildDiscoverCacheKey({ page: 1, sortBy: 'popularity.desc' }).endsWith(':IN'),
      true,
    );
    assert.equal(
      buildDiscoverCacheKey({ page: 1, sortBy: 'popularity.desc', region: 'US' }).endsWith(':US'),
      true,
    );
    assert.equal(
      buildDiscoverCacheKey({ page: 1, sortBy: 'popularity.desc', genreIds: [878, 28, 878] }),
      buildDiscoverCacheKey({ page: 1, sortBy: 'popularity.desc', genreIds: [28, 878] }),
    );
    assert.ok(
      buildDiscoverCacheKey({ page: 1, sortBy: 'popularity.desc', genreIds: [878, 28] }).includes(
        ':28|878:',
      ),
    );
    assert.equal(buildSearchCacheKey({ query: 'Dune', page: 1 }).endsWith(':IN'), true);
    assert.equal(buildSearchCacheKey({ query: 'Dune', page: 1, region: 'US' }).endsWith(':US'), true);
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
    assert.deepEqual(details.watchProviders, {
      region: 'IN',
      link: null,
      flatrate: [],
      rent: [],
      buy: [],
    });
    assert.deepEqual(details.recommendations, []);
  });

  it('normalizes watch providers by region, deduplicates, sorts, caps per bucket, and sanitizes link', () => {
    const manyProviders = Array.from({ length: 10 }, (_, idx) => ({
      provider_id: 100 + idx,
      provider_name: `Provider ${idx}`,
      logo_path: `/logo-${idx}.png`,
      display_priority: 10 - idx,
    }));

    const providers = normalizeWatchProviders(
      {
        results: {
          IN: {
            link: 'https://www.themoviedb.org/movie/7/watch?locale=IN',
            flatrate: [
              ...manyProviders,
              { provider_id: 109, provider_name: 'Duplicate', logo_path: '/dup.png', display_priority: 0 },
            ],
            rent: [{ provider_id: 2, provider_name: 'Apple TV', logo_path: '/atv.png', display_priority: 3 }],
            buy: [{ provider_id: 3, provider_name: 'Google Play', logo_path: null, display_priority: 4 }],
          },
          US: {
            link: 'javascript:alert(1)',
            flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/nf.png' }],
            rent: [],
            buy: [],
          },
        },
      },
      'IN',
    );

    assert.equal(providers.region, 'IN');
    assert.equal(providers.link, 'https://www.themoviedb.org/movie/7/watch?locale=IN');
    assert.equal(providers.flatrate.length, 8);
    assert.equal(providers.flatrate[0]?.providerId, 109);
    assert.equal(providers.flatrate[0]?.logoUrl, 'https://image.tmdb.org/t/p/w92/dup.png');
    assert.equal(providers.rent[0]?.providerName, 'Apple TV');
    assert.equal(providers.buy[0]?.logoUrl, null);

    // Unsafe link scheme sanitized to null.
    const usProviders = normalizeWatchProviders(
      {
        results: {
          US: {
            link: 'javascript:alert(1)',
            flatrate: [{ provider_id: 8, provider_name: 'Netflix', logo_path: '/nf.png' }],
            rent: [],
            buy: [],
          },
        },
      },
      'US',
    );
    assert.equal(usProviders.link, null);

    // Missing region returns empty buckets.
    const missing = normalizeWatchProviders({ results: {} }, 'JP');
    assert.deepEqual(missing, { region: 'JP', link: null, flatrate: [], rent: [], buy: [] });
  });

  it('caps movie recommendations at 12 and excludes self and duplicates', () => {
    const rawRecommendations = Array.from({ length: 16 }, (_, idx) => ({
      id: idx === 0 ? 7 : 1000 + idx,
      title: `Rec ${idx}`,
      overview: 'Overview',
      vote_average: 7,
      vote_count: 100,
      genre_ids: [18],
      original_language: 'en',
    }));
    // Insert duplicate of id 1001.
    rawRecommendations.splice(2, 0, rawRecommendations[1]!);

    const details = normalizeMovieDetails({
      id: 7,
      title: 'Main Movie',
      overview: 'Plot',
      vote_average: 8,
      vote_count: 100,
      genres: [{ id: 18, name: 'Drama' }],
      original_language: 'en',
      recommendations: { results: rawRecommendations },
    });

    assert.equal(details.recommendations.length, TMDB_MAX_RECOMMENDATIONS);
    assert.equal(details.recommendations.length, 12);
    assert.equal(details.recommendations.some((movie) => movie.id === 7), false);
    assert.equal(new Set(details.recommendations.map((movie) => movie.id)).size, 12);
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
    assert.equal(detail.watchProviders.region, 'IN');
    assert.ok(detail.watchProviders.flatrate.length > 0);
    assert.ok(detail.watchProviders.rent.length > 0);
    assert.ok(detail.watchProviders.buy.length > 0);
    assert.equal(
      detail.watchProviders.link,
      'https://www.themoviedb.org/movie/900001/watch?locale=IN',
    );
    assert.ok(detail.recommendations.length > 0);
    assert.ok(detail.recommendations.length <= TMDB_MAX_RECOMMENDATIONS);
    assert.equal(detail.recommendations.some((movie) => movie.id === 900001), false);

    // US providers differ from IN providers.
    const detailUs = getFixtureMovieDetails(900001, 'US');
    assert.equal(detailUs.watchProviders.region, 'US');
    assert.equal(detailUs.watchProviders.flatrate[0]?.providerName, 'Netflix');
    assert.equal(
      detailUs.watchProviders.link,
      'https://www.themoviedb.org/movie/900001/watch?locale=US',
    );

    // Missing region returns empty provider buckets cleanly.
    const detailJp = getFixtureMovieDetails(900001, 'JP');
    assert.deepEqual(detailJp.watchProviders, {
      region: 'JP',
      link: null,
      flatrate: [],
      rent: [],
      buy: [],
    });

    // Movie 900012 intentionally has US providers only (missing IN).
    const detailInMissing = getFixtureMovieDetails(900012, 'IN');
    assert.deepEqual(detailInMissing.watchProviders, {
      region: 'IN',
      link: null,
      flatrate: [],
      rent: [],
      buy: [],
    });
    const detailUsPresent = getFixtureMovieDetails(900012, 'US');
    assert.ok(detailUsPresent.watchProviders.flatrate.length > 0);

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

  it('uses pipe-separated OR semantics for multi-genre discover and matches fixture parity', () => {
    assert.equal(buildDiscoverWithGenresParam(undefined), undefined);
    assert.equal(buildDiscoverWithGenresParam([]), undefined);
    assert.equal(buildDiscoverWithGenresParam([28]), '28');
    assert.equal(buildDiscoverWithGenresParam([878, 28, 12, 878, 35]), '12|28|35|878');

    // Empty genreIds returns full fixture catalog (paginated).
    const emptyGenres = getFixtureDiscoverMovies({
      page: 1,
      genreIds: [],
      sortBy: 'popularity.desc',
    });
    assert.equal(emptyGenres.totalResults, 12);

    // Single genre preserved.
    const sciFiOnly = getFixtureDiscoverMovies({
      page: 1,
      genreIds: [878],
      sortBy: 'popularity.desc',
    });
    assert.ok(sciFiOnly.results.length > 0);
    assert.ok(sciFiOnly.results.every((movie) => movie.genreIds.includes(878)));

    // Multiple genres use OR semantics (Sci-Fi OR Horror; no fixture has both).
    const multiGenre = getFixtureDiscoverMovies({
      page: 1,
      genreIds: [878, 27],
      sortBy: 'popularity.desc',
    });
    assert.ok(multiGenre.totalResults >= 3);
    assert.ok(
      multiGenre.results.every(
        (movie) => movie.genreIds.includes(878) || movie.genreIds.includes(27),
      ),
    );
    assert.ok(multiGenre.results.some((movie) => movie.genreIds.includes(878)));
    assert.ok(multiGenre.results.some((movie) => movie.genreIds.includes(27)));
  });
});
