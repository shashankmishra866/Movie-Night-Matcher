import { useQueryClient } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import {
  ArrowLeft,
  Bookmark,
  Clapperboard,
  Film,
  RotateCcw,
  UserRound,
  Users,
} from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/features/auth';
import {
  countActiveFilters,
  FeaturedHero,
  FilterModal,
  GenreChips,
  getDiscoveryErrorMessage,
  mergeUniqueMovies,
  MOVIE_LIST_SECTIONS,
  MovieCard,
  MovieGridFooter,
  MovieGridSkeleton,
  MovieRow,
  PersonalizedRow,
  SearchBar,
  useDiscoveryStore,
  useGenresQuery,
  useInfiniteMovieListQuery,
  useMovieFeedQuery,
  useMovieListQuery,
  type MovieListCategory,
  type MovieSummary,
} from '@/features/discovery';
import { colors, layout, radii, spacing } from '@/theme';
import { useDebounce, useNetworkStatus } from '@/utils';

const MAX_DISCOVER_WIDTH = 1360;

function computeGridColumns(width: number): number {
  if (width >= 1200) return 5;
  if (width >= 900) return 4;
  if (width >= 640) return 3;
  return 2;
}

export default function DiscoverScreen() {
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 768;
  const gridColumns = computeGridColumns(width);
  const railCardWidth = isWideScreen ? 176 : 148;

  const user = useAuthStore((state) => state.user);
  const network = useNetworkStatus();
  const queryClient = useQueryClient();
  const [refreshingBrowse, setRefreshingBrowse] = useState(false);

  const searchInput = useDiscoveryStore((state) => state.searchInput);
  const filters = useDiscoveryStore((state) => state.filters);
  const selectedCategory = useDiscoveryStore((state) => state.selectedCategory);
  const filterModalVisible = useDiscoveryStore((state) => state.filterModalVisible);
  const setSearchInput = useDiscoveryStore((state) => state.setSearchInput);
  const clearSearch = useDiscoveryStore((state) => state.clearSearch);
  const toggleGenre = useDiscoveryStore((state) => state.toggleGenre);
  const setFilters = useDiscoveryStore((state) => state.setFilters);
  const setSelectedCategory = useDiscoveryStore((state) => state.setSelectedCategory);
  const resetFilters = useDiscoveryStore((state) => state.resetFilters);
  const resetAll = useDiscoveryStore((state) => state.resetAll);
  const setFilterModalVisible = useDiscoveryStore((state) => state.setFilterModalVisible);

  const debouncedQuery = useDebounce(searchInput, 350);
  const activeFilterCount = countActiveFilters(filters);

  const isSearchOrFilterMode = debouncedQuery.trim().length >= 2 || activeFilterCount > 0;
  const isGridMode = isSearchOrFilterMode || selectedCategory !== null;

  const genresQuery = useGenresQuery();
  const heroQuery = useMovieListQuery('trending');
  // Prevent a duplicate trending request when Discover is showing horizontal rails.
  const feedQuery = useMovieFeedQuery(
    debouncedQuery,
    filters,
    isSearchOrFilterMode && selectedCategory === null,
  );
  const categoryGridQuery = useInfiniteMovieListQuery(selectedCategory);
  const activeGridQuery = selectedCategory !== null ? categoryGridQuery : feedQuery;

  const movies = useMemo(
    () => mergeUniqueMovies(activeGridQuery.data?.pages),
    [activeGridQuery.data?.pages],
  );
  const latestSource =
    selectedCategory !== null
      ? categoryGridQuery.data?.pages[0]?.source
      : isSearchOrFilterMode
        ? feedQuery.data?.pages[0]?.source
        : heroQuery.data?.source;
  const heroMovie = heroQuery.data?.results[0] ?? null;
  const genres = genresQuery.data?.genres ?? [];

  const isGuest = Boolean(user?.isAnonymous);
  const isDebouncing = searchInput.trim() !== debouncedQuery.trim();
  const isOffline = network.isConnected === false;

  const selectedCategoryTitle =
    selectedCategory !== null
      ? (MOVIE_LIST_SECTIONS.find((section) => section.category === selectedCategory)?.title ??
        'Movies')
      : null;

  const headingLabel =
    selectedCategoryTitle !== null
      ? selectedCategoryTitle
      : feedQuery.mode === 'search'
        ? `Results for "${debouncedQuery.trim()}"`
        : 'Filtered Movies';

  const handleOpenMovie = useCallback((movie: MovieSummary) => {
    router.push({ pathname: '/movie/[id]', params: { id: String(movie.id) } });
  }, []);

  const handleOpenProfile = useCallback(() => {
    router.push('/profile' as Href);
  }, []);

  const handleSeeAll = useCallback(
    (category: MovieListCategory) => {
      setSelectedCategory(category);
    },
    [setSelectedCategory],
  );

  const handleBrowseRefresh = async () => {
    setRefreshingBrowse(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['tmdb', 'genres'] }),
        queryClient.invalidateQueries({ queryKey: ['tmdb', 'list'] }),
        queryClient.invalidateQueries({ queryKey: ['tmdb', 'personalized'] }),
      ]);
    } finally {
      setRefreshingBrowse(false);
    }
  };

  const handleEndReached = () => {
    if (
      activeGridQuery.hasNextPage &&
      !activeGridQuery.isFetchingNextPage &&
      !activeGridQuery.isFetchNextPageError
    ) {
      void activeGridQuery.fetchNextPage();
    }
  };

  const sharedTopControls = (
    <View style={styles.headerBlock}>
      <View style={styles.topBar}>
        <Pressable
          onPress={resetAll}
          style={styles.brandRow}
          accessibilityRole="button"
          accessibilityLabel="Movie Night Matcher home"
        >
          <View style={styles.brandBadge}>
            <Clapperboard size={20} color={colors.brand.coral} />
          </View>
          <View style={styles.brandCopy}>
            <Text variant="caption" tone="amber" style={styles.kicker}>
              DISCOVER
            </Text>
            <Text variant="heading" numberOfLines={1}>
              Movie Night Matcher
            </Text>
          </View>
        </Pressable>

        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open movie rooms"
            onPress={() => router.push('/rooms')}
            style={({ pressed }) => [styles.roomsBtn, pressed && styles.accountPressed]}
            testID="discover-rooms-button"
          >
            <Users size={16} color={colors.brand.amber} />
            <Text variant="caption" tone="primary" style={styles.roomsBtnText}>
              Rooms
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open profile, watchlist, and preferences"
            onPress={handleOpenProfile}
            style={({ pressed }) => [styles.accountBtn, pressed && styles.accountPressed]}
            testID="discover-profile-button"
          >
            <Bookmark size={18} color={colors.text.primary} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isGuest ? 'Open guest account' : 'Open account'}
            onPress={() => router.push('/account')}
            style={({ pressed }) => [styles.accountBtn, pressed && styles.accountPressed]}
            testID="discover-account-button"
          >
            <UserRound size={18} color={isGuest ? colors.brand.amber : colors.text.primary} />
            {isGuest ? <View style={styles.guestDot} /> : null}
          </Pressable>
        </View>
      </View>

      {isOffline ? (
        <ErrorBanner
          tone="warning"
          message="You appear to be offline. Cached movies remain visible until your connection returns."
        />
      ) : null}

      <SearchBar
        value={searchInput}
        onChangeText={setSearchInput}
        onClear={clearSearch}
        onOpenFilters={() => setFilterModalVisible(true)}
        activeFilterCount={activeFilterCount}
        isSearching={
          isDebouncing ||
          (activeGridQuery.isFetching &&
            !activeGridQuery.isFetchingNextPage &&
            movies.length > 0 &&
            isGridMode)
        }
      />

      {genres.length > 0 && feedQuery.mode !== 'search' ? (
        <GenreChips
          genres={genres}
          selectedGenreIds={filters.genreIds}
          onToggleGenre={toggleGenre}
          onClearGenres={() => setFilters({ ...filters, genreIds: [] })}
        />
      ) : null}
    </View>
  );

  const gridHeader = (
    <View style={styles.gridHeaderBlock}>
      {sharedTopControls}

      <View style={styles.sectionHeader}>
        <View style={styles.sectionLeft}>
          {selectedCategory !== null ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to all movie sections"
              hitSlop={8}
              onPress={() => setSelectedCategory(null)}
              style={styles.backChip}
              testID="discover-back-to-rows"
            >
              <ArrowLeft size={14} color={colors.text.primary} />
              <Text variant="caption" tone="primary" style={styles.backChipText}>
                All Sections
              </Text>
            </Pressable>
          ) : null}
          <Text variant="heading" numberOfLines={1} style={styles.sectionTitle}>
            {headingLabel}
          </Text>
        </View>

        {latestSource === 'fixture' ? (
          <View style={styles.fixturePill}>
            <Text variant="caption" tone="amber" style={styles.fixturePillText}>
              SAMPLE DATA
            </Text>
          </View>
        ) : null}
      </View>

      {activeGridQuery.isError && movies.length > 0 ? (
        <ErrorBanner message={getDiscoveryErrorMessage(activeGridQuery.error)} />
      ) : null}
    </View>
  );

  const gridEmpty = activeGridQuery.isLoading ? (
    <MovieGridSkeleton count={gridColumns * 2} />
  ) : activeGridQuery.isError ? (
    <View style={styles.stateBox}>
      <ErrorBanner message={getDiscoveryErrorMessage(activeGridQuery.error)} />
      <Button
        label="Retry"
        fullWidth={false}
        icon={<RotateCcw size={16} color={colors.text.onBrand} />}
        onPress={() => void activeGridQuery.refetch()}
        testID="discover-retry-button"
      />
    </View>
  ) : (
    <View style={styles.stateBox}>
      <View style={styles.emptyIcon}>
        <Film size={28} color={colors.text.muted} />
      </View>
      <Text variant="heading">No movies found</Text>
      <Text variant="bodySmall" tone="secondary" style={styles.emptyCopy}>
        Try a different search term or reset your active filters to explore more titles.
      </Text>
      <Button
        label={feedQuery.mode === 'search' ? 'Clear Search & Filters' : 'Reset Filters'}
        variant="secondary"
        fullWidth={false}
        onPress={feedQuery.mode === 'search' ? resetAll : resetFilters}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {isGridMode ? (
        <FlatList
          key={`grid-cols-${gridColumns}`}
          data={movies}
          keyExtractor={(item) => String(item.id)}
          numColumns={gridColumns}
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={[styles.listContent, isWideScreen && styles.widePadding]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={gridHeader}
          ListEmptyComponent={gridEmpty}
          ListFooterComponent={
            <MovieGridFooter
              isFetchingNextPage={activeGridQuery.isFetchingNextPage}
              isFetchNextPageError={activeGridQuery.isFetchNextPageError}
              hasNextPage={Boolean(activeGridQuery.hasNextPage)}
              itemCount={movies.length}
              source={latestSource}
              onRetryNextPage={() => void activeGridQuery.fetchNextPage()}
            />
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.cardSlot,
                activeGridQuery.isFetching && !activeGridQuery.isFetchingNextPage && styles.dimmed,
              ]}
            >
              <MovieCard movie={item} onPress={handleOpenMovie} />
            </View>
          )}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={activeGridQuery.isRefetching && !activeGridQuery.isFetchingNextPage}
              onRefresh={() => {
                void genresQuery.refetch();
                void activeGridQuery.refetch();
              }}
              tintColor={colors.brand.coral}
              colors={[colors.brand.coral]}
            />
          }
        />
      ) : (
        <ScrollView
          contentContainerStyle={[styles.browseContent, isWideScreen && styles.widePadding]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshingBrowse || heroQuery.isRefetching}
              onRefresh={() => {
                void handleBrowseRefresh();
              }}
              tintColor={colors.brand.coral}
              colors={[colors.brand.coral]}
            />
          }
        >
          {sharedTopControls}

          {heroMovie ? (
            <FeaturedHero
              movie={heroMovie}
              source={heroQuery.data?.source}
              isWideScreen={isWideScreen}
              onViewDetails={handleOpenMovie}
            />
          ) : heroQuery.isLoading ? (
            <View style={[styles.heroSkeleton, isWideScreen && styles.heroSkeletonWide]} />
          ) : null}

          <View style={styles.rowsContainer}>
            <PersonalizedRow
              cardWidth={railCardWidth}
              isWideScreen={isWideScreen}
              onPressMovie={handleOpenMovie}
              onOpenProfile={handleOpenProfile}
            />

            {MOVIE_LIST_SECTIONS.map((section) => (
              <MovieRow
                key={section.category}
                category={section.category}
                title={section.title}
                cardWidth={railCardWidth}
                isWideScreen={isWideScreen}
                onPressMovie={handleOpenMovie}
                onSeeAll={handleSeeAll}
              />
            ))}
          </View>

          <Text variant="caption" tone="muted" style={styles.attribution}>
            {latestSource === 'fixture'
              ? 'Offline sample catalog active. Add TMDB_API_TOKEN in functions/.secret.local for live TMDB artwork and full catalogue.'
              : 'This product uses the TMDB API but is not endorsed or certified by TMDB.'}
          </Text>
        </ScrollView>
      )}

      <FilterModal
        visible={filterModalVisible}
        genres={genres}
        initialFilters={filters}
        onApply={setFilters}
        onClose={() => setFilterModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.canvas,
  },
  listContent: {
    paddingHorizontal: layout.screenPaddingHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    maxWidth: MAX_DISCOVER_WIDTH,
    width: '100%',
    alignSelf: 'center',
  },
  browseContent: {
    paddingHorizontal: layout.screenPaddingHorizontal,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
    maxWidth: MAX_DISCOVER_WIDTH,
    width: '100%',
    alignSelf: 'center',
  },
  widePadding: {
    paddingHorizontal: spacing.xxl,
  },
  headerBlock: {
    gap: spacing.sm,
  },
  gridHeaderBlock: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  brandBadge: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.brand.coralSoft,
    borderWidth: 1,
    borderColor: colors.brand.coralBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandCopy: {
    flex: 1,
  },
  kicker: {
    letterSpacing: 1.5,
    fontWeight: '700',
    fontSize: 10,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  roomsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 42,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.pill,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  roomsBtnText: {
    fontWeight: '700',
  },
  accountBtn: {
    width: 42,
    height: 42,
    borderRadius: radii.pill,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountPressed: {
    opacity: 0.8,
  },
  guestDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amber,
  },
  heroSkeleton: {
    height: 340,
    borderRadius: radii.xl,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  heroSkeletonWide: {
    height: 440,
  },
  rowsContainer: {
    gap: spacing.xl,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  sectionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    flexWrap: 'wrap',
  },
  sectionTitle: {
    flexShrink: 1,
  },
  backChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  backChipText: {
    fontWeight: '600',
  },
  fixturePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  fixturePillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  columnWrapper: {
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  cardSlot: {
    flex: 1,
  },
  dimmed: {
    opacity: 0.72,
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xxl,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radii.pill,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCopy: {
    textAlign: 'center',
    maxWidth: 300,
  },
  attribution: {
    textAlign: 'center',
    opacity: 0.75,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
});
