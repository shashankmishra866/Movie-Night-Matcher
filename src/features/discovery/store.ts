import { create } from 'zustand';

import type { DiscoverSortOption, MovieFilters, MovieListCategory } from './types';

export const DEFAULT_MOVIE_FILTERS: MovieFilters = {
  genreIds: [],
  year: null,
  minRating: null,
  sortBy: 'popularity.desc',
};

interface DiscoveryStoreState {
  searchInput: string;
  filters: MovieFilters;
  selectedCategory: MovieListCategory | null;
  filterModalVisible: boolean;
  setSearchInput: (value: string) => void;
  clearSearch: () => void;
  toggleGenre: (genreId: number) => void;
  setFilters: (filters: MovieFilters) => void;
  setSortBy: (sortBy: DiscoverSortOption) => void;
  setSelectedCategory: (category: MovieListCategory | null) => void;
  resetFilters: () => void;
  resetAll: () => void;
  setFilterModalVisible: (visible: boolean) => void;
}

export const useDiscoveryStore = create<DiscoveryStoreState>((set) => ({
  searchInput: '',
  filters: DEFAULT_MOVIE_FILTERS,
  selectedCategory: null,
  filterModalVisible: false,
  setSearchInput: (searchInput) =>
    set((state) => ({
      searchInput,
      selectedCategory: searchInput.trim().length > 0 ? null : state.selectedCategory,
    })),
  clearSearch: () => set({ searchInput: '' }),
  toggleGenre: (genreId) =>
    set((state) => {
      const exists = state.filters.genreIds.includes(genreId);
      const nextGenres = exists
        ? state.filters.genreIds.filter((id) => id !== genreId)
        : state.filters.genreIds.length >= 5
          ? state.filters.genreIds
          : [...state.filters.genreIds, genreId];
      return {
        selectedCategory: null,
        filters: {
          ...state.filters,
          genreIds: nextGenres,
        },
      };
    }),
  setFilters: (filters) => set({ filters, selectedCategory: null }),
  setSortBy: (sortBy) =>
    set((state) => ({
      selectedCategory: null,
      filters: {
        ...state.filters,
        sortBy,
      },
    })),
  setSelectedCategory: (selectedCategory) =>
    set(
      selectedCategory
        ? { selectedCategory, searchInput: '', filters: DEFAULT_MOVIE_FILTERS }
        : { selectedCategory: null },
    ),
  resetFilters: () => set({ filters: DEFAULT_MOVIE_FILTERS }),
  resetAll: () =>
    set({
      searchInput: '',
      filters: DEFAULT_MOVIE_FILTERS,
      selectedCategory: null,
    }),
  setFilterModalVisible: (filterModalVisible) => set({ filterModalVisible }),
}));
