import { Image } from 'expo-image';
import { router } from 'expo-router';
import {
  Bookmark,
  CheckCircle2,
  Clapperboard,
  Eye,
  Globe,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Trash2,
} from 'lucide-react-native';
import { memo, useCallback, useMemo, useState } from 'react';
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
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useGenresQuery } from '@/features/discovery';
import {
  getProfileErrorMessage,
  PROFILE_DEFAULT_REGION,
  PROFILE_MAX_FAVORITE_GENRES,
  SUPPORTED_STREAMING_REGIONS,
  useMarkWatchedMutation,
  useSavePreferencesMutation,
  useToggleWatchlistMutation,
  useUserPreferencesQuery,
  useWatchedHistoryQuery,
  useWatchlistQuery,
  type WatchedItem,
  type WatchlistItem,
} from '@/features/profile';
import { colors, layout, radii, spacing } from '@/theme';

type ProfileTab = 'watchlist' | 'watched' | 'preferences';

const RATING_VALUES = [1, 2, 3, 4, 5] as const;

function normalizeSortedGenres(ids: readonly number[]): number[] {
  return [...new Set(ids)].sort((a, b) => a - b);
}

function areGenreListsEqual(a: readonly number[], b: readonly number[]): boolean {
  if (a.length !== b.length) return false;
  return a.every((id, index) => id === b[index]);
}

const PosterThumb = memo(function PosterThumb({
  posterUrl,
  title,
}: {
  posterUrl: string | null;
  title: string;
}) {
  const [imageError, setImageError] = useState(false);
  const showImage = Boolean(posterUrl) && !imageError;

  return (
    <View style={styles.thumbFrame}>
      {showImage ? (
        <Image
          source={{ uri: posterUrl! }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={180}
          cachePolicy="memory-disk"
          onError={() => setImageError(true)}
        />
      ) : (
        <Clapperboard size={22} color={colors.text.muted} accessibilityLabel={title} />
      )}
    </View>
  );
});

const WatchlistRow = memo(function WatchlistRow({
  item,
  busy,
  onOpen,
  onRemove,
}: {
  item: WatchlistItem;
  busy: boolean;
  onOpen: (movieId: number) => void;
  onRemove: (movieId: number) => void;
}) {
  return (
    <Card variant="default" style={styles.rowCard}>
      <View style={styles.itemRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open details for ${item.title}`}
          onPress={() => onOpen(item.movieId)}
          style={styles.itemMainPress}
        >
          <PosterThumb posterUrl={item.posterUrl} title={item.title} />
          <View style={styles.itemInfo}>
            <Text variant="label" tone="primary" numberOfLines={2}>
              {item.title}
            </Text>
            <View style={styles.itemMeta}>
              {item.releaseYear ? (
                <Text variant="caption" tone="secondary">
                  {item.releaseYear}
                </Text>
              ) : null}
              {item.voteAverage > 0 ? (
                <View style={styles.inlineRating}>
                  <Star size={12} color={colors.brand.amber} fill={colors.brand.amber} />
                  <Text variant="caption" tone="amber" style={styles.boldText}>
                    {item.voteAverage.toFixed(1)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${item.title} from watchlist`}
          disabled={busy}
          onPress={() => onRemove(item.movieId)}
          style={({ pressed }) => [
            styles.iconActionBtn,
            pressed && styles.pressed,
            busy && styles.disabled,
          ]}
          testID={`watchlist-remove-${item.movieId}`}
        >
          <Trash2 size={17} color={colors.status.danger} />
        </Pressable>
      </View>
    </Card>
  );
});

const WatchedRow = memo(function WatchedRow({
  item,
  busy,
  onOpen,
  onRate,
  onRemove,
}: {
  item: WatchedItem;
  busy: boolean;
  onOpen: (movieId: number) => void;
  onRate: (item: WatchedItem, rating: number | null) => void;
  onRemove: (movieId: number) => void;
}) {
  return (
    <Card variant="default" style={styles.rowCard}>
      <View style={styles.watchedContainer}>
        <View style={styles.itemRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open details for ${item.title}`}
            onPress={() => onOpen(item.movieId)}
            style={styles.itemMainPress}
          >
            <PosterThumb posterUrl={item.posterUrl} title={item.title} />
            <View style={styles.itemInfo}>
              <Text variant="label" tone="primary" numberOfLines={2}>
                {item.title}
              </Text>
              <View style={styles.itemMeta}>
                {item.releaseYear ? (
                  <Text variant="caption" tone="secondary">
                    {item.releaseYear}
                  </Text>
                ) : null}
                {item.voteAverage > 0 ? (
                  <View style={styles.inlineRating}>
                    <Star size={12} color={colors.brand.amber} fill={colors.brand.amber} />
                    <Text variant="caption" tone="amber" style={styles.boldText}>
                      {item.voteAverage.toFixed(1)}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${item.title} from watched history`}
            disabled={busy}
            onPress={() => onRemove(item.movieId)}
            style={({ pressed }) => [
              styles.iconActionBtn,
              pressed && styles.pressed,
              busy && styles.disabled,
            ]}
            testID={`watched-remove-${item.movieId}`}
          >
            <Trash2 size={17} color={colors.status.danger} />
          </Pressable>
        </View>

        <View style={styles.ratingBar}>
          <Text variant="caption" tone="muted">
            Your rating
          </Text>
          <View style={styles.starsRow}>
            {RATING_VALUES.map((starValue) => {
              const active = item.rating !== null && starValue <= item.rating;
              return (
                <Pressable
                  key={starValue}
                  accessibilityRole="button"
                  accessibilityLabel={
                    item.rating === starValue
                      ? `Clear ${starValue} star rating for ${item.title}`
                      : `Rate ${item.title} ${starValue} out of 5 stars`
                  }
                  disabled={busy}
                  onPress={() => onRate(item, item.rating === starValue ? null : starValue)}
                  hitSlop={6}
                  style={({ pressed }) => [
                    styles.starBtn,
                    pressed && styles.pressed,
                    busy && styles.disabled,
                  ]}
                  testID={`watched-rate-${item.movieId}-${starValue}`}
                >
                  <Star
                    size={18}
                    color={active ? colors.brand.amber : colors.text.muted}
                    fill={active ? colors.brand.amber : 'transparent'}
                  />
                </Pressable>
              );
            })}
            <Text
              variant="caption"
              tone={item.rating ? 'amber' : 'muted'}
              style={styles.ratingLabel}
            >
              {item.rating ? `${item.rating}/5` : 'Unrated'}
            </Text>
          </View>
        </View>
      </View>
    </Card>
  );
});

function ListSkeleton() {
  return (
    <View style={styles.skeletonList}>
      {[0, 1, 2, 3].map((idx) => (
        <View key={idx} style={styles.skeletonRow} />
      ))}
    </View>
  );
}

export default function ProfileScreen() {
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 768;

  const [activeTab, setActiveTab] = useState<ProfileTab>('watchlist');
  const [actionError, setActionError] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [pendingMovieId, setPendingMovieId] = useState<number | null>(null);

  const prefsQuery = useUserPreferencesQuery();
  const watchlistQuery = useWatchlistQuery();
  const watchedQuery = useWatchedHistoryQuery();
  const genresQuery = useGenresQuery();

  const toggleWatchlistMutation = useToggleWatchlistMutation();
  const markWatchedMutation = useMarkWatchedMutation();
  const savePreferencesMutation = useSavePreferencesMutation();

  const savedRegion = prefsQuery.data?.preferredRegion ?? PROFILE_DEFAULT_REGION;
  const savedGenres = useMemo(
    () => normalizeSortedGenres(prefsQuery.data?.favoriteGenreIds ?? []),
    [prefsQuery.data?.favoriteGenreIds],
  );

  // Sync draft preferences whenever saved query data changes without using an effect.
  const [draftRegion, setDraftRegion] = useState<string>(savedRegion);
  const [draftGenres, setDraftGenres] = useState<number[]>(savedGenres);
  const [syncedPrefsKey, setSyncedPrefsKey] = useState<string>(
    `${savedRegion}:${savedGenres.join(',')}`,
  );
  const currentPrefsKey = `${savedRegion}:${savedGenres.join(',')}`;
  if (currentPrefsKey !== syncedPrefsKey) {
    setSyncedPrefsKey(currentPrefsKey);
    setDraftRegion(savedRegion);
    setDraftGenres(savedGenres);
  }

  const normalizedDraftGenres = useMemo(() => normalizeSortedGenres(draftGenres), [draftGenres]);
  const hasUnsavedChanges =
    draftRegion !== savedRegion || !areGenreListsEqual(normalizedDraftGenres, savedGenres);

  const handleOpenMovie = useCallback((movieId: number) => {
    router.push({ pathname: '/movie/[id]', params: { id: String(movieId) } });
  }, []);

  const handleRemoveWatchlist = useCallback(
    async (movieId: number) => {
      setActionError(null);
      setPendingMovieId(movieId);
      try {
        await toggleWatchlistMutation.mutateAsync({ movieId });
      } catch (err) {
        setActionError(getProfileErrorMessage(err));
      } finally {
        setPendingMovieId(null);
      }
    },
    [toggleWatchlistMutation],
  );

  const handleRateWatched = useCallback(
    async (item: WatchedItem, rating: number | null) => {
      setActionError(null);
      setPendingMovieId(item.movieId);
      try {
        await markWatchedMutation.mutateAsync({
          action: 'set',
          movieId: item.movieId,
          movie: {
            title: item.title,
            posterPath: item.posterPath,
            posterUrl: item.posterUrl,
            releaseYear: item.releaseYear,
            voteAverage: item.voteAverage,
            genreIds: item.genreIds,
          },
          rating,
        });
      } catch (err) {
        setActionError(getProfileErrorMessage(err));
      } finally {
        setPendingMovieId(null);
      }
    },
    [markWatchedMutation],
  );

  const handleRemoveWatched = useCallback(
    async (movieId: number) => {
      setActionError(null);
      setPendingMovieId(movieId);
      try {
        await markWatchedMutation.mutateAsync({ action: 'remove', movieId });
      } catch (err) {
        setActionError(getProfileErrorMessage(err));
      } finally {
        setPendingMovieId(null);
      }
    },
    [markWatchedMutation],
  );

  const handleToggleGenre = (genreId: number) => {
    setSaveFeedback(null);
    setActionError(null);
    setDraftGenres((prev) => {
      if (prev.includes(genreId)) {
        return prev.filter((id) => id !== genreId);
      }
      if (prev.length >= PROFILE_MAX_FAVORITE_GENRES) {
        return prev;
      }
      return [...prev, genreId];
    });
  };

  const handleSelectRegion = (code: string) => {
    setSaveFeedback(null);
    setActionError(null);
    setDraftRegion(code);
  };

  const handleSavePreferences = async () => {
    setActionError(null);
    setSaveFeedback(null);
    try {
      const result = await savePreferencesMutation.mutateAsync({
        preferredRegion: draftRegion,
        favoriteGenreIds: normalizedDraftGenres,
      });
      setSaveFeedback(
        result.unchanged
          ? 'Your preferences are already up to date.'
          : 'Preferences saved. Streaming availability will use your selected region.',
      );
    } catch (err) {
      setActionError(getProfileErrorMessage(err));
    }
  };

  const watchlistItems = watchlistQuery.data ?? [];
  const watchedItems = watchedQuery.data ?? [];
  const genres = genresQuery.data?.genres ?? [];

  const tabBar = (
    <View style={styles.tabsRow}>
      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: activeTab === 'watchlist' }}
        onPress={() => {
          setActiveTab('watchlist');
          setActionError(null);
        }}
        style={[styles.tabBtn, activeTab === 'watchlist' && styles.tabBtnActive]}
        testID="profile-tab-watchlist"
      >
        <Bookmark
          size={15}
          color={activeTab === 'watchlist' ? colors.text.onBrand : colors.text.secondary}
        />
        <Text
          variant="caption"
          tone={activeTab === 'watchlist' ? 'onBrand' : 'secondary'}
          style={styles.tabLabel}
        >
          Watchlist ({watchlistItems.length})
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: activeTab === 'watched' }}
        onPress={() => {
          setActiveTab('watched');
          setActionError(null);
        }}
        style={[styles.tabBtn, activeTab === 'watched' && styles.tabBtnActive]}
        testID="profile-tab-watched"
      >
        <Eye
          size={15}
          color={activeTab === 'watched' ? colors.text.onBrand : colors.text.secondary}
        />
        <Text
          variant="caption"
          tone={activeTab === 'watched' ? 'onBrand' : 'secondary'}
          style={styles.tabLabel}
        >
          Watched ({watchedItems.length})
        </Text>
      </Pressable>

      <Pressable
        accessibilityRole="tab"
        accessibilityState={{ selected: activeTab === 'preferences' }}
        onPress={() => {
          setActiveTab('preferences');
          setActionError(null);
        }}
        style={[styles.tabBtn, activeTab === 'preferences' && styles.tabBtnActive]}
        testID="profile-tab-preferences"
      >
        <SlidersHorizontal
          size={15}
          color={activeTab === 'preferences' ? colors.text.onBrand : colors.text.secondary}
        />
        <Text
          variant="caption"
          tone={activeTab === 'preferences' ? 'onBrand' : 'secondary'}
          style={styles.tabLabel}
        >
          Preferences
        </Text>
      </Pressable>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <View style={[styles.container, isWideScreen && styles.containerWide]}>
        {tabBar}

        {actionError ? <ErrorBanner message={actionError} /> : null}

        {activeTab === 'watchlist' ? (
          <FlatList
            data={watchlistItems}
            keyExtractor={(item) => String(item.movieId)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={watchlistQuery.isRefetching}
                onRefresh={() => void watchlistQuery.refetch()}
                tintColor={colors.brand.coral}
                colors={[colors.brand.coral]}
              />
            }
            renderItem={({ item }) => (
              <WatchlistRow
                item={item}
                busy={pendingMovieId === item.movieId && toggleWatchlistMutation.isPending}
                onOpen={handleOpenMovie}
                onRemove={(id) => void handleRemoveWatchlist(id)}
              />
            )}
            ListEmptyComponent={
              watchlistQuery.isLoading ? (
                <ListSkeleton />
              ) : watchlistQuery.isError ? (
                <View style={styles.stateBox}>
                  <ErrorBanner message={getProfileErrorMessage(watchlistQuery.error)} />
                  <Button
                    label="Retry"
                    variant="secondary"
                    fullWidth={false}
                    icon={<RotateCcw size={16} color={colors.text.primary} />}
                    onPress={() => void watchlistQuery.refetch()}
                  />
                </View>
              ) : (
                <View style={styles.stateBox}>
                  <View style={styles.emptyIcon}>
                    <Bookmark size={26} color={colors.text.muted} />
                  </View>
                  <Text variant="heading">Your watchlist is empty</Text>
                  <Text variant="bodySmall" tone="secondary" style={styles.emptyCopy}>
                    Save movies from Discover or Movie Details to keep track of what you want to
                    watch next.
                  </Text>
                  <Button
                    label="Browse Movies"
                    fullWidth={false}
                    onPress={() => router.replace('/')}
                  />
                </View>
              )
            }
          />
        ) : activeTab === 'watched' ? (
          <FlatList
            data={watchedItems}
            keyExtractor={(item) => String(item.movieId)}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={watchedQuery.isRefetching}
                onRefresh={() => void watchedQuery.refetch()}
                tintColor={colors.brand.coral}
                colors={[colors.brand.coral]}
              />
            }
            renderItem={({ item }) => (
              <WatchedRow
                item={item}
                busy={pendingMovieId === item.movieId && markWatchedMutation.isPending}
                onOpen={handleOpenMovie}
                onRate={(movie, rating) => void handleRateWatched(movie, rating)}
                onRemove={(id) => void handleRemoveWatched(id)}
              />
            )}
            ListEmptyComponent={
              watchedQuery.isLoading ? (
                <ListSkeleton />
              ) : watchedQuery.isError ? (
                <View style={styles.stateBox}>
                  <ErrorBanner message={getProfileErrorMessage(watchedQuery.error)} />
                  <Button
                    label="Retry"
                    variant="secondary"
                    fullWidth={false}
                    icon={<RotateCcw size={16} color={colors.text.primary} />}
                    onPress={() => void watchedQuery.refetch()}
                  />
                </View>
              ) : (
                <View style={styles.stateBox}>
                  <View style={styles.emptyIcon}>
                    <Eye size={26} color={colors.text.muted} />
                  </View>
                  <Text variant="heading">No watched movies yet</Text>
                  <Text variant="bodySmall" tone="secondary" style={styles.emptyCopy}>
                    Mark movies as watched to build your history, rate favorites 1–5, and filter
                    them out of future movie nights.
                  </Text>
                  <Button
                    label="Browse Movies"
                    fullWidth={false}
                    onPress={() => router.replace('/')}
                  />
                </View>
              )
            }
          />
        ) : (
          <ScrollView
            contentContainerStyle={styles.prefsContent}
            showsVerticalScrollIndicator={false}
          >
            {prefsQuery.isError ? (
              <View style={styles.stateBox}>
                <ErrorBanner message={getProfileErrorMessage(prefsQuery.error)} />
                <Button
                  label="Retry"
                  variant="secondary"
                  fullWidth={false}
                  icon={<RotateCcw size={16} color={colors.text.primary} />}
                  onPress={() => void prefsQuery.refetch()}
                />
              </View>
            ) : (
              <>
                {saveFeedback ? (
                  <View style={styles.successBanner} testID="preferences-save-success">
                    <CheckCircle2 size={18} color={colors.status.success} />
                    <Text variant="bodySmall" tone="success" style={styles.successText}>
                      {saveFeedback}
                    </Text>
                  </View>
                ) : null}

                <Card variant="elevated" style={styles.prefCard}>
                  <View style={styles.prefHeader}>
                    <Globe size={18} color={colors.brand.amber} />
                    <View style={styles.prefHeaderCopy}>
                      <Text variant="heading">Streaming Region</Text>
                      <Text variant="bodySmall" tone="secondary">
                        Used to display where movies are available to stream, rent, or buy.
                      </Text>
                    </View>
                  </View>

                  <View style={styles.chipsWrap}>
                    {SUPPORTED_STREAMING_REGIONS.map((region) => {
                      const selected = draftRegion === region.code;
                      return (
                        <Pressable
                          key={region.code}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Select ${region.label} (${region.code})`}
                          onPress={() => handleSelectRegion(region.code)}
                          style={({ pressed }) => [
                            styles.chip,
                            selected && styles.chipSelected,
                            pressed && styles.pressed,
                          ]}
                          testID={`region-chip-${region.code}`}
                        >
                          <Text
                            variant="caption"
                            tone={selected ? 'onBrand' : 'secondary'}
                            style={styles.boldText}
                          >
                            {region.code} · {region.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </Card>

                <Card variant="elevated" style={styles.prefCard}>
                  <View style={styles.prefHeader}>
                    <SlidersHorizontal size={18} color={colors.brand.coral} />
                    <View style={styles.prefHeaderCopy}>
                      <Text variant="heading">
                        Favorite Genres ({normalizedDraftGenres.length}/
                        {PROFILE_MAX_FAVORITE_GENRES})
                      </Text>
                      <Text variant="bodySmall" tone="secondary">
                        Pick up to {PROFILE_MAX_FAVORITE_GENRES} genres to personalize your Picked
                        for You row on Discover.
                      </Text>
                    </View>
                  </View>

                  {genresQuery.isLoading ? (
                    <Text variant="bodySmall" tone="muted">
                      Loading genres...
                    </Text>
                  ) : genresQuery.isError ? (
                    <ErrorBanner message="Unable to load genres right now. Please retry later." />
                  ) : (
                    <View style={styles.chipsWrap}>
                      {genres.map((genre) => {
                        const selected = draftGenres.includes(genre.id);
                        const atLimit =
                          !selected && draftGenres.length >= PROFILE_MAX_FAVORITE_GENRES;
                        return (
                          <Pressable
                            key={genre.id}
                            accessibilityRole="button"
                            accessibilityState={{ selected, disabled: atLimit }}
                            accessibilityLabel={`${selected ? 'Remove' : 'Select'} ${genre.name}`}
                            disabled={atLimit}
                            onPress={() => handleToggleGenre(genre.id)}
                            style={({ pressed }) => [
                              styles.chip,
                              selected && styles.chipSelectedAmber,
                              atLimit && styles.disabled,
                              pressed && styles.pressed,
                            ]}
                            testID={`genre-pref-chip-${genre.id}`}
                          >
                            <Text
                              variant="caption"
                              tone={selected ? 'amber' : 'secondary'}
                              style={styles.boldText}
                            >
                              {genre.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  )}
                </Card>

                <Button
                  label="Save Preferences"
                  loading={savePreferencesMutation.isPending}
                  disabled={!hasUnsavedChanges || prefsQuery.isLoading}
                  onPress={() => void handleSavePreferences()}
                  testID="save-preferences-button"
                />
              </>
            )}
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.canvas,
  },
  container: {
    flex: 1,
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
    paddingHorizontal: layout.screenPaddingHorizontal,
    paddingTop: spacing.sm,
    gap: spacing.md,
  },
  containerWide: {
    paddingHorizontal: spacing.xl,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    backgroundColor: colors.background.surface,
    padding: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.pill,
  },
  tabBtnActive: {
    backgroundColor: colors.brand.coral,
  },
  tabLabel: {
    fontWeight: '700',
  },
  listContent: {
    gap: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  rowCard: {
    padding: spacing.sm,
  },
  watchedContainer: {
    gap: spacing.sm,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemMainPress: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  thumbFrame: {
    width: 56,
    height: 84,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemInfo: {
    flex: 1,
    gap: 4,
  },
  itemMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  inlineRating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconActionBtn: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  starBtn: {
    padding: 2,
  },
  ratingLabel: {
    minWidth: 48,
    textAlign: 'right',
    fontWeight: '600',
  },
  skeletonList: {
    gap: spacing.sm,
  },
  skeletonRow: {
    height: 108,
    borderRadius: radii.lg,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.subtle,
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
    maxWidth: 320,
  },
  prefsContent: {
    gap: spacing.md,
    paddingBottom: spacing.xxl,
  },
  prefCard: {
    gap: spacing.md,
  },
  prefHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  prefHeaderCopy: {
    flex: 1,
    gap: 2,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  chipSelected: {
    backgroundColor: colors.brand.coral,
    borderColor: colors.brand.coral,
  },
  chipSelectedAmber: {
    backgroundColor: colors.brand.amberSoft,
    borderColor: colors.brand.amberBorder,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.status.successSoft,
    borderWidth: 1,
    borderColor: colors.status.successBorder,
  },
  successText: {
    flex: 1,
  },
  boldText: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.72,
  },
  disabled: {
    opacity: 0.45,
  },
});
