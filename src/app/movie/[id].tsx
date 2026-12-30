import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import {
  Bookmark,
  BookmarkCheck,
  Calendar,
  Check,
  Clapperboard,
  Clock,
  Eye,
  Play,
  RotateCcw,
  Star,
  UserRound,
} from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { LoadingScreen } from '@/components/feedback/LoadingScreen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import {
  getDiscoveryErrorMessage,
  MoreLikeThisRow,
  useMovieDetailsQuery,
  WatchProvidersSection,
  type MovieSummary,
} from '@/features/discovery';
import {
  getProfileErrorMessage,
  useEffectiveRegion,
  useMarkWatchedMutation,
  useToggleWatchlistMutation,
  useWatchedHistoryQuery,
  useWatchlistQuery,
} from '@/features/profile';
import { colors, layout, radii, spacing } from '@/theme';

function formatRuntime(minutes: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export default function MovieDetailsScreen() {
  const { width } = useWindowDimensions();
  const isWideScreen = width >= 768;

  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const rawId = Array.isArray(params.id) ? params.id[0] : params.id;
  const parsedId = rawId && /^\d+$/.test(rawId) ? Number.parseInt(rawId, 10) : null;

  const preferredRegion = useEffectiveRegion();
  const { data, isLoading, isError, error, refetch } = useMovieDetailsQuery(
    parsedId,
    preferredRegion,
  );

  const watchlistQuery = useWatchlistQuery();
  const watchedQuery = useWatchedHistoryQuery();
  const toggleWatchlistMutation = useToggleWatchlistMutation();
  const markWatchedMutation = useMarkWatchedMutation();

  const [imageState, setImageState] = useState<{
    movieId: number | null;
    heroError: boolean;
    heroLoading: boolean;
    posterError: boolean;
  }>({
    movieId: parsedId,
    heroError: false,
    heroLoading: true,
    posterError: false,
  });
  const [actionError, setActionError] = useState<string | null>(null);

  const isCurrentMovie = imageState.movieId === parsedId;
  const heroError = isCurrentMovie ? imageState.heroError : false;
  const heroLoading = isCurrentMovie ? imageState.heroLoading : true;
  const posterError = isCurrentMovie ? imageState.posterError : false;

  const isInWatchlist = useMemo(() => {
    if (parsedId === null) return false;
    return (watchlistQuery.data ?? []).some((item) => item.movieId === parsedId);
  }, [parsedId, watchlistQuery.data]);

  const watchedEntry = useMemo(() => {
    if (parsedId === null) return null;
    return (watchedQuery.data ?? []).find((item) => item.movieId === parsedId) ?? null;
  }, [parsedId, watchedQuery.data]);

  const handleOpenRecommendation = useCallback((rec: MovieSummary) => {
    router.push({ pathname: '/movie/[id]', params: { id: String(rec.id) } });
  }, []);

  if (parsedId === null) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <View style={styles.centerBox}>
          <ErrorBanner message="Invalid movie ID." />
          <Button
            label="Go Back"
            variant="secondary"
            fullWidth={false}
            onPress={() => router.back()}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return <LoadingScreen message="Loading movie details..." />;
  }

  if (isError || !data) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <View style={styles.centerBox}>
          <ErrorBanner message={getDiscoveryErrorMessage(error)} />
          <View style={styles.errorActions}>
            <Button
              label="Go Back"
              variant="secondary"
              fullWidth={false}
              onPress={() => router.back()}
              style={styles.flexBtn}
            />
            <Button
              label="Retry"
              fullWidth={false}
              icon={<RotateCcw size={16} color={colors.text.onBrand} />}
              onPress={() => void refetch()}
              style={styles.flexBtn}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const { movie, source } = data;
  const runtimeLabel = formatRuntime(movie.runtimeMinutes);
  const heroUri = movie.backdropUrl ?? movie.posterUrl;
  const showHeroImage = Boolean(heroUri) && !heroError;
  const showPosterThumb = isWideScreen && Boolean(movie.posterUrl) && !posterError;

  const handleWatchTrailer = async () => {
    if (!movie.trailerYoutubeKey) return;
    await WebBrowser.openBrowserAsync(
      `https://www.youtube.com/watch?v=${encodeURIComponent(movie.trailerYoutubeKey)}`,
    );
  };

  const buildMovieMetadata = () => ({
    title: movie.title,
    posterPath: movie.posterPath,
    posterUrl: movie.posterUrl,
    releaseYear: movie.releaseYear,
    voteAverage: movie.voteAverage,
    genreIds: movie.genreIds,
  });

  const handleToggleWatchlist = async () => {
    setActionError(null);
    try {
      await toggleWatchlistMutation.mutateAsync(
        isInWatchlist ? { movieId: movie.id } : { movieId: movie.id, movie: buildMovieMetadata() },
      );
    } catch (err) {
      setActionError(getProfileErrorMessage(err));
    }
  };

  const handleToggleWatched = async () => {
    setActionError(null);
    try {
      if (watchedEntry) {
        await markWatchedMutation.mutateAsync({ action: 'remove', movieId: movie.id });
      } else {
        await markWatchedMutation.mutateAsync({
          action: 'set',
          movieId: movie.id,
          movie: buildMovieMetadata(),
          rating: null,
        });
      }
    } catch (err) {
      setActionError(getProfileErrorMessage(err));
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: movie.title }} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.hero, isWideScreen ? styles.heroWide : styles.heroMobile]}>
          {showHeroImage ? (
            <>
              {heroLoading ? <View style={styles.heroLoadingFill} /> : null}
              <Image
                source={{ uri: heroUri! }}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                transition={280}
                cachePolicy="memory-disk"
                onLoadEnd={() =>
                  setImageState((prev) =>
                    prev.movieId === parsedId
                      ? { ...prev, heroLoading: false }
                      : {
                          movieId: parsedId,
                          heroError: false,
                          heroLoading: false,
                          posterError: false,
                        },
                  )
                }
                onError={() =>
                  setImageState((prev) =>
                    prev.movieId === parsedId
                      ? { ...prev, heroLoading: false, heroError: true }
                      : {
                          movieId: parsedId,
                          heroError: true,
                          heroLoading: false,
                          posterError: false,
                        },
                  )
                }
              />
            </>
          ) : (
            <View style={styles.heroPlaceholder}>
              <LinearGradient
                colors={['#1E1B24', '#13161F', '#0B0D12']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.fillAbsolute}
              />
              <Clapperboard
                size={isWideScreen ? 88 : 56}
                color="rgba(229, 72, 77, 0.24)"
                strokeWidth={1.3}
              />
            </View>
          )}
          <LinearGradient
            colors={['rgba(11, 13, 18, 0.1)', 'rgba(11, 13, 18, 0.65)', colors.background.canvas]}
            locations={[0, 0.55, 1]}
            style={styles.heroGradient}
          />
          {source === 'fixture' ? (
            <View style={styles.fixtureBadge}>
              <Text variant="caption" tone="amber" style={styles.fixtureText}>
                SAMPLE DATA
              </Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.content, isWideScreen && styles.contentWide]}>
          <View style={[styles.headerCluster, isWideScreen && styles.headerClusterWide]}>
            {showPosterThumb ? (
              <Image
                source={{ uri: movie.posterUrl! }}
                style={styles.posterThumb}
                contentFit="cover"
                transition={220}
                cachePolicy="memory-disk"
                onError={() =>
                  setImageState((prev) =>
                    prev.movieId === parsedId
                      ? { ...prev, posterError: true }
                      : {
                          movieId: parsedId,
                          heroError: false,
                          heroLoading: false,
                          posterError: true,
                        },
                  )
                }
              />
            ) : null}

            <View style={styles.headerDetails}>
              <View style={styles.titleBlock}>
                <Text variant="display" style={isWideScreen ? styles.titleWide : undefined}>
                  {movie.title}
                </Text>
                {movie.tagline ? (
                  <Text variant="bodySmall" tone="amber" style={styles.tagline}>
                    &ldquo;{movie.tagline}&rdquo;
                  </Text>
                ) : null}
              </View>

              <View style={styles.metaRow}>
                {movie.voteAverage > 0 ? (
                  <View style={styles.ratingPill}>
                    <Star size={14} color={colors.brand.amber} fill={colors.brand.amber} />
                    <Text variant="label" tone="amber">
                      {movie.voteAverage.toFixed(1)}
                    </Text>
                    <Text variant="caption" tone="muted">
                      ({movie.voteCount.toLocaleString()})
                    </Text>
                  </View>
                ) : null}

                {movie.releaseYear ? (
                  <View style={styles.metaChip}>
                    <Calendar size={14} color={colors.text.secondary} />
                    <Text variant="caption" tone="secondary">
                      {movie.releaseYear}
                    </Text>
                  </View>
                ) : null}

                {runtimeLabel ? (
                  <View style={styles.metaChip}>
                    <Clock size={14} color={colors.text.secondary} />
                    <Text variant="caption" tone="secondary">
                      {runtimeLabel}
                    </Text>
                  </View>
                ) : null}
              </View>

              {movie.genres.length > 0 ? (
                <View style={styles.genreRow}>
                  {movie.genres.map((genre) => (
                    <View key={genre.id} style={styles.genreTag}>
                      <Text variant="caption" tone="secondary">
                        {genre.name}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}

              <View style={styles.actionsRow}>
                {movie.trailerYoutubeKey ? (
                  <Button
                    label="Watch Trailer"
                    fullWidth={false}
                    onPress={() => void handleWatchTrailer()}
                    icon={<Play size={18} color={colors.text.onBrand} fill={colors.text.onBrand} />}
                  />
                ) : null}

                <Button
                  label={isInWatchlist ? 'In Watchlist' : 'Watchlist'}
                  variant="secondary"
                  fullWidth={false}
                  loading={toggleWatchlistMutation.isPending}
                  disabled={markWatchedMutation.isPending}
                  onPress={() => void handleToggleWatchlist()}
                  style={isInWatchlist ? styles.activeWatchlistBtn : undefined}
                  icon={
                    isInWatchlist ? (
                      <BookmarkCheck size={17} color={colors.brand.amber} />
                    ) : (
                      <Bookmark size={17} color={colors.text.primary} />
                    )
                  }
                  testID="movie-watchlist-button"
                />

                <Button
                  label={watchedEntry ? 'Watched' : 'Mark Watched'}
                  variant="secondary"
                  fullWidth={false}
                  loading={markWatchedMutation.isPending}
                  disabled={toggleWatchlistMutation.isPending}
                  onPress={() => void handleToggleWatched()}
                  style={watchedEntry ? styles.activeWatchedBtn : undefined}
                  icon={
                    watchedEntry ? (
                      <Check size={17} color={colors.status.success} />
                    ) : (
                      <Eye size={17} color={colors.text.primary} />
                    )
                  }
                  testID="movie-watched-button"
                />
              </View>

              {actionError ? <ErrorBanner message={actionError} /> : null}
            </View>
          </View>

          <Card variant="default">
            <Text variant="label" tone="secondary">
              Synopsis
            </Text>
            <Text variant="body" tone="primary">
              {movie.overview || 'No synopsis available.'}
            </Text>
            {movie.director ? (
              <View style={styles.directorRow}>
                <Text variant="caption" tone="muted">
                  Directed by{' '}
                </Text>
                <Text variant="caption" tone="primary" style={styles.directorName}>
                  {movie.director}
                </Text>
              </View>
            ) : null}
          </Card>

          <WatchProvidersSection providers={movie.watchProviders} />

          {movie.cast.length > 0 ? (
            <View style={styles.castSection}>
              <Text variant="heading">Top Cast</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.castList}
              >
                {movie.cast.map((member) => (
                  <View key={member.id} style={styles.castCard}>
                    <View style={styles.castAvatar}>
                      {member.profileUrl ? (
                        <Image
                          source={{ uri: member.profileUrl }}
                          style={StyleSheet.absoluteFill}
                          contentFit="cover"
                        />
                      ) : (
                        <UserRound size={22} color={colors.text.muted} />
                      )}
                    </View>
                    <Text
                      variant="caption"
                      tone="primary"
                      numberOfLines={1}
                      style={styles.castName}
                    >
                      {member.name}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={1}>
                      {member.character}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}

          <MoreLikeThisRow
            recommendations={movie.recommendations}
            cardWidth={isWideScreen ? 168 : 140}
            isWideScreen={isWideScreen}
            onPressMovie={handleOpenRecommendation}
          />

          <Text variant="caption" tone="muted" style={styles.attribution}>
            {source === 'fixture'
              ? 'Offline sample catalog active. Add TMDB_API_TOKEN in functions/.secret.local for live TMDB artwork.'
              : 'This product uses the TMDB API but is not endorsed or certified by TMDB.'}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.canvas,
  },
  scrollContent: {
    paddingBottom: spacing.xxl,
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    padding: layout.screenPaddingHorizontal,
    gap: spacing.md,
    maxWidth: layout.maxFormWidth,
    width: '100%',
    alignSelf: 'center',
  },
  errorActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  hero: {
    backgroundColor: colors.background.surface,
    justifyContent: 'flex-end',
  },
  heroMobile: {
    height: 260,
  },
  heroWide: {
    height: 420,
  },
  heroLoadingFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background.elevated,
  },
  fillAbsolute: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroPlaceholder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.elevated,
  },
  heroGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '85%',
  },
  fixtureBadge: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  fixtureText: {
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  content: {
    paddingHorizontal: layout.screenPaddingHorizontal,
    gap: spacing.md,
    maxWidth: 1080,
    width: '100%',
    alignSelf: 'center',
    marginTop: -spacing.xxl,
  },
  contentWide: {
    paddingHorizontal: spacing.xxl,
    marginTop: -spacing.xxxl - spacing.lg,
    gap: spacing.lg,
  },
  headerCluster: {
    gap: spacing.md,
  },
  headerClusterWide: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: spacing.xl,
  },
  posterThumb: {
    width: 164,
    height: 246,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border.default,
    backgroundColor: colors.background.elevated,
  },
  headerDetails: {
    flex: 1,
    gap: spacing.sm,
  },
  titleBlock: {
    gap: spacing.xxs,
  },
  titleWide: {
    fontSize: 40,
    lineHeight: 46,
  },
  tagline: {
    fontStyle: 'italic',
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  ratingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  genreRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  genreTag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.sm,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    paddingTop: spacing.xxs,
  },
  activeWatchlistBtn: {
    borderColor: colors.brand.amberBorder,
    backgroundColor: colors.brand.amberSoft,
  },
  activeWatchedBtn: {
    borderColor: colors.status.successBorder,
    backgroundColor: colors.status.successSoft,
  },
  directorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border.subtle,
  },
  directorName: {
    fontWeight: '600',
  },
  castSection: {
    gap: spacing.sm,
  },
  castList: {
    gap: spacing.sm,
  },
  castCard: {
    width: 112,
    gap: 4,
  },
  castAvatar: {
    width: 112,
    height: 132,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  castName: {
    fontWeight: '600',
  },
  attribution: {
    textAlign: 'center',
    marginTop: spacing.sm,
    opacity: 0.75,
  },
});
