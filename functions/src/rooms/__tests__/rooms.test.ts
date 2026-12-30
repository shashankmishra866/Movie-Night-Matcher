import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  generateRoomCode,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
  ROOM_CODE_PATTERN,
} from '../code.js';
import { buildRoomDeckRequest, fetchRoomDeckPage, filterExcludedMovies } from '../deck.js';
import { loadHostWatchedMovieIds } from '../index.js';
import {
  castVoteInputSchema,
  createRoomInputSchema,
  joinRoomInputSchema,
  MAX_ROOM_PARTICIPANTS,
  roomDeckFiltersSchema,
  roomMatchRuleSchema,
} from '../schemas.js';

describe('room code utilities', () => {
  it('generates 6-character unambiguous uppercase codes', () => {
    for (let i = 0; i < 50; i += 1) {
      const code = generateRoomCode();
      assert.equal(code.length, ROOM_CODE_LENGTH);
      assert.equal(ROOM_CODE_PATTERN.test(code), true);
      assert.equal(/[01OI]/.test(code), false);
    }
  });

  it('normalizes lowercase and hyphenated invite codes', () => {
    assert.equal(normalizeRoomCode(' k7m-4px '), 'K7M4PX');
    assert.equal(joinRoomInputSchema.parse({ code: 'ab-c23d' }).code, 'ABC23D');
    assert.equal(joinRoomInputSchema.safeParse({ code: '00OO11' }).success, false);
  });
});

describe('room schemas', () => {
  it('defaults to unanimous, 24h TTL, and max 12 participants', () => {
    const parsed = createRoomInputSchema.parse({ name: 'Friday Night' });
    assert.deepEqual(parsed.matchRule, { mode: 'unanimous', thresholdRatio: null });
    assert.equal(parsed.ttlHours, 24);
    assert.equal(parsed.maxParticipants, MAX_ROOM_PARTICIPANTS);
    assert.equal(MAX_ROOM_PARTICIPANTS, 12);
    assert.equal(parsed.deckFilters.excludeWatched, false);
    assert.equal(roomDeckFiltersSchema.parse({}).excludeWatched, false);
    assert.equal(roomDeckFiltersSchema.parse({ excludeWatched: true }).excludeWatched, true);
  });

  it('accepts only 50%, 67%, and 75% threshold presets', () => {
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.5 }).success, true);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.67 }).success, true);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.75 }).success, true);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: 0.6 }).success, false);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'threshold', thresholdRatio: null }).success, false);
    assert.equal(roomMatchRuleSchema.safeParse({ mode: 'unanimous', thresholdRatio: 0.5 }).success, false);
  });

  it('rejects invalid TTL options and participant limits over 12', () => {
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', ttlHours: 12 }).success, false);
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', ttlHours: 6 }).success, true);
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', ttlHours: 48 }).success, true);
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', maxParticipants: 13 }).success, false);
    assert.equal(createRoomInputSchema.safeParse({ name: 'Test', maxParticipants: 1 }).success, false);
  });

  it('validates castVote input including clientVoteId idempotency key', () => {
    assert.equal(
      castVoteInputSchema.safeParse({
        roomId: 'room-1',
        movieId: 900001,
        decision: 'like',
        clientVoteId: 'u1:900001:12345',
      }).success,
      true,
    );
    assert.equal(
      castVoteInputSchema.safeParse({
        roomId: 'room-1',
        movieId: 900001,
        decision: 'superlike',
        clientVoteId: 'u1:900001:12345',
      }).success,
      false,
    );
  });
});

describe('room deck seeder (offline fixtures)', () => {
  it('loads all 12 offline fixtures on page 1 with hasMore=false', async () => {
    const deck = await fetchRoomDeckPage({
      filters: {
        category: 'trending',
        genreIds: [],
        minRating: null,
        year: null,
        excludeWatched: false,
      },
      page: 1,
      useFixtures: true,
      token: null,
    });
    assert.equal(deck.source, 'fixture');
    assert.equal(deck.movies.length, 12);
    assert.equal(deck.hasMore, false);

    const page2 = await fetchRoomDeckPage({
      filters: {
        category: 'trending',
        genreIds: [],
        minRating: null,
        year: null,
        excludeWatched: false,
      },
      page: 2,
      useFixtures: true,
      token: null,
    });
    assert.equal(page2.movies.length, 0);
  });

  it('filters fixtures cleanly by genre and rating', async () => {
    const deck = await fetchRoomDeckPage({
      filters: {
        category: 'top_rated',
        genreIds: [878],
        minRating: 8,
        year: null,
        excludeWatched: false,
      },
      page: 1,
      useFixtures: true,
      token: null,
    });
    assert.equal(deck.movies[0]?.title, 'Orbital Horizon');
    assert.ok(deck.movies.every((movie) => movie.genreIds.includes(878) && movie.voteAverage >= 8));
  });

  it('excludes host watched movies and falls back cleanly on narrow filters or empty watched list', async () => {
    const watched = new Set([900001, 900002]);
    const filtered = await fetchRoomDeckPage({
      filters: {
        category: 'trending',
        genreIds: [],
        minRating: null,
        year: null,
        excludeWatched: true,
      },
      page: 1,
      useFixtures: true,
      token: null,
      excludedMovieIds: watched,
    });
    assert.equal(filtered.movies.length, 10);
    assert.equal(filtered.movies.some((m) => watched.has(m.id)), false);

    // Narrow filter where every matching movie is watched -> falls back to unwatched full catalog.
    const narrowAllWatched = await fetchRoomDeckPage({
      filters: {
        category: 'top_rated',
        genreIds: [878],
        minRating: 8,
        year: null,
        excludeWatched: true,
      },
      page: 1,
      useFixtures: true,
      token: null,
      excludedMovieIds: new Set([900001]),
    });
    assert.equal(narrowAllWatched.movies.length, 11);
    assert.equal(narrowAllWatched.movies.some((m) => m.id === 900001), false);

    // All 12 fixtures watched -> returns empty deck without re-adding watched movies.
    const allIds = new Set(Array.from({ length: 12 }, (_, idx) => 900001 + idx));
    const emptyDeck = await fetchRoomDeckPage({
      filters: {
        category: 'trending',
        genreIds: [],
        minRating: null,
        year: null,
        excludeWatched: true,
      },
      page: 1,
      useFixtures: true,
      token: null,
      excludedMovieIds: allIds,
    });
    assert.equal(emptyDeck.movies.length, 0);

    // Host has no watched entries -> full catalog preserved.
    const noWatched = await fetchRoomDeckPage({
      filters: {
        category: 'trending',
        genreIds: [],
        minRating: null,
        year: null,
        excludeWatched: true,
      },
      page: 1,
      useFixtures: true,
      token: null,
      excludedMovieIds: new Set(),
    });
    assert.equal(noWatched.movies.length, 12);
    assert.deepEqual(
      filterExcludedMovies([{ id: 1 }, { id: 2 }, { id: 3 }], new Set([2])),
      [{ id: 1 }, { id: 3 }],
    );
  });

  it('loadHostWatchedMovieIds skips Firestore read when excludeWatched is false', async () => {
    let fetchCalls = 0;
    const disabledSet = await loadHostWatchedMovieIds(false, async () => {
      fetchCalls += 1;
      return [{ id: '900001' }];
    });
    assert.equal(fetchCalls, 0);
    assert.equal(disabledSet.size, 0);

    const emptySet = await loadHostWatchedMovieIds(true, async () => {
      fetchCalls += 1;
      return [];
    });
    assert.equal(fetchCalls, 1);
    assert.equal(emptySet.size, 0);

    const loadedSet = await loadHostWatchedMovieIds(true, async () => {
      fetchCalls += 1;
      return [{ id: '900001' }, { id: 'invalid' }, { id: '900005' }];
    });
    assert.equal(fetchCalls, 2);
    assert.deepEqual([...loadedSet].sort((a, b) => a - b), [900001, 900005]);
  });

  it('uses OR semantics (.some) for multi-genre offline fixture decks', async () => {
    const deck = await fetchRoomDeckPage({
      filters: {
        category: 'trending',
        genreIds: [878, 27], // Sci-Fi OR Horror (no single fixture has both)
        minRating: null,
        year: null,
        excludeWatched: false,
      },
      page: 1,
      useFixtures: true,
      token: null,
    });
    assert.ok(deck.movies.length >= 3);
    assert.ok(
      deck.movies.every(
        (movie) => movie.genreIds.includes(878) || movie.genreIds.includes(27),
      ),
    );
    assert.ok(deck.movies.some((movie) => movie.genreIds.includes(878)));
    assert.ok(deck.movies.some((movie) => movie.genreIds.includes(27)));
  });

  it('live TMDB deck returns 20 movies by default on trending with no genre restriction', async () => {
    const makePagePayload = (page: number, startId: number) => ({
      page,
      total_pages: 5,
      total_results: 100,
      results: Array.from({ length: 20 }, (_, idx) => ({
        id: startId + idx,
        title: `Movie ${startId + idx}`,
        overview: 'Plot',
        vote_average: 7.5,
        vote_count: 100,
        genre_ids: [18],
        original_language: 'en',
      })),
    });

    const seenUrls: string[] = [];
    const fakeFetch = async (url: string) => {
      seenUrls.push(url);
      const parsedUrl = new URL(url);
      const requestedPage = Number(parsedUrl.searchParams.get('page') ?? '1');
      return new Response(
        JSON.stringify(makePagePayload(requestedPage, requestedPage === 1 ? 100 : 200)),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const defaults = createRoomInputSchema.parse({ name: 'Default Room' });
    assert.deepEqual(defaults.deckFilters.genreIds, []);
    assert.equal(defaults.deckFilters.excludeWatched, false);

    const page1 = await fetchRoomDeckPage({
      filters: defaults.deckFilters,
      page: 1,
      useFixtures: false,
      token: 'test-token',
      excludedMovieIds: new Set(),
      fetchImpl: fakeFetch,
    });
    assert.equal(page1.movies.length, 20);
    assert.equal(page1.page, 1);
    assert.equal(page1.hasMore, true);
    assert.equal(page1.source, 'tmdb');
    assert.ok(seenUrls[0]?.includes('/trending/movie/week'));
    assert.equal(seenUrls[0]?.includes('with_genres'), false);

    // Load More continues pagination cleanly onto page 2 with 20 more movies.
    const page2 = await fetchRoomDeckPage({
      filters: defaults.deckFilters,
      page: page1.page + 1,
      useFixtures: false,
      token: 'test-token',
      excludedMovieIds: new Set(),
      fetchImpl: fakeFetch,
    });
    assert.equal(page2.movies.length, 20);
    assert.equal(page2.page, 2);
    assert.equal(page2.hasMore, true);
    assert.ok(seenUrls[1]?.includes('page=2'));
  });

  it('live TMDB multi-genre query uses pipe-separated OR semantics and preserves 20-movie deck', async () => {
    const req = buildRoomDeckRequest(
      {
        category: 'trending',
        genreIds: [28, 12, 10752, 18, 35],
        minRating: null,
        year: null,
        excludeWatched: false,
      },
      1,
    );
    assert.equal(req.path, '/discover/movie');
    assert.equal(req.query.with_genres, '12|18|28|35|10752');

    let capturedUrl = '';
    const page = await fetchRoomDeckPage({
      filters: {
        category: 'trending',
        genreIds: [28, 12, 10752, 18, 35],
        minRating: null,
        year: null,
        excludeWatched: false,
      },
      page: 1,
      useFixtures: false,
      token: 'test-token',
      fetchImpl: async (url) => {
        capturedUrl = url;
        return new Response(
          JSON.stringify({
            page: 1,
            total_pages: 40,
            total_results: 800,
            results: Array.from({ length: 20 }, (_, idx) => ({
              id: 500 + idx,
              title: `Match ${idx}`,
              overview: 'Plot',
              vote_average: 7.2,
              vote_count: 120,
              genre_ids: [28],
              original_language: 'en',
            })),
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      },
    });

    const parsed = new URL(capturedUrl);
    assert.equal(parsed.pathname, '/3/discover/movie');
    assert.equal(parsed.searchParams.get('with_genres'), '12|18|28|35|10752');
    assert.equal(page.movies.length, 20);
    assert.equal(page.hasMore, true);
  });
});
