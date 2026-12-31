import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Text } from 'react-native';

import { fetchSearchMovies, fetchTrendingMovies } from '@/features/discovery/api';
import { useMovieFeedQuery } from '@/features/discovery/hooks';
import { DEFAULT_MOVIE_FILTERS } from '@/features/discovery/store';

jest.mock('@/lib/firebase', () => ({
  getFirebaseFunctions: jest.fn(),
}));

jest.mock('@/features/discovery/api', () => ({
  fetchDiscoverMovies: jest.fn(),
  fetchGenres: jest.fn(),
  fetchMovieDetails: jest.fn(),
  fetchMovieList: jest.fn(),
  fetchSearchMovies: jest.fn(async () => ({
    page: 1,
    totalPages: 1,
    totalResults: 0,
    results: [],
    source: 'fixture',
  })),
  fetchTrendingMovies: jest.fn(async () => ({
    page: 1,
    totalPages: 1,
    totalResults: 0,
    results: [],
    source: 'fixture',
  })),
}));

const clients: QueryClient[] = [];

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  clients.push(client);
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  };
}

function Probe({ query, enabled }: { query: string; enabled: boolean }) {
  const feed = useMovieFeedQuery(query, DEFAULT_MOVIE_FILTERS, enabled);
  return <Text>{feed.isSuccess ? 'loaded' : feed.isFetching ? 'loading' : 'idle'}</Text>;
}

afterEach(() => {
  jest.clearAllMocks();
  while (clients.length > 0) {
    clients.pop()?.clear();
  }
});

describe('useMovieFeedQuery gating', () => {
  it('does not fetch trending movies when disabled in Discover browse mode', async () => {
    const Wrapper = createWrapper();
    const screen = await render(
      <Wrapper>
        <Probe query="" enabled={false} />
      </Wrapper>,
    );
    expect(screen.getByText('idle')).toBeTruthy();
    expect(fetchTrendingMovies).not.toHaveBeenCalled();
    expect(fetchSearchMovies).not.toHaveBeenCalled();
  });

  it('fetches search movies when enabled in search mode', async () => {
    const Wrapper = createWrapper();
    const screen = await render(
      <Wrapper>
        <Probe query="dune" enabled />
      </Wrapper>,
    );
    expect(await screen.findByText('loaded')).toBeTruthy();
    expect(fetchSearchMovies).toHaveBeenCalledTimes(1);
    expect(fetchSearchMovies).toHaveBeenCalledWith('dune', 1, null);
    expect(fetchTrendingMovies).not.toHaveBeenCalled();
  });
});
