import { beforeEach, describe, expect, it } from '@jest/globals';

import { DEFAULT_MOVIE_FILTERS, useDiscoveryStore } from '@/features/discovery/store';

describe('useDiscoveryStore', () => {
  beforeEach(() => {
    useDiscoveryStore.getState().resetAll();
    useDiscoveryStore.getState().setFilterModalVisible(false);
  });

  it('toggles genre filters and enforces max 5 selections', () => {
    const store = useDiscoveryStore.getState();
    for (const id of [1, 2, 3, 4, 5, 6]) {
      store.toggleGenre(id);
    }
    expect(useDiscoveryStore.getState().filters.genreIds).toEqual([1, 2, 3, 4, 5]);

    useDiscoveryStore.getState().toggleGenre(3);
    expect(useDiscoveryStore.getState().filters.genreIds).toEqual([1, 2, 4, 5]);
  });

  it('clears search and resets filters independently', () => {
    useDiscoveryStore.getState().setSearchInput('matrix');
    useDiscoveryStore.getState().setFilters({
      genreIds: [878],
      year: 1999,
      minRating: 8,
      sortBy: 'vote_average.desc',
    });

    useDiscoveryStore.getState().clearSearch();
    expect(useDiscoveryStore.getState().searchInput).toBe('');
    expect(useDiscoveryStore.getState().filters.genreIds).toEqual([878]);

    useDiscoveryStore.getState().resetFilters();
    expect(useDiscoveryStore.getState().filters).toEqual(DEFAULT_MOVIE_FILTERS);
  });
});
