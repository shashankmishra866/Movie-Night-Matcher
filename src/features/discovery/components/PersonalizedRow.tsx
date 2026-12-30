import { ChevronLeft, ChevronRight, RotateCcw, Sparkles } from 'lucide-react-native';
import { memo, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useUserPreferencesQuery } from '@/features/profile';
import { colors, radii, spacing } from '@/theme';

import { getDiscoveryErrorMessage } from '../errors';
import { usePersonalizedMoviesQuery } from '../hooks';
import type { MovieSummary } from '../types';
import { MovieCard } from './MovieCard';
import { MovieCardSkeleton } from './MovieCardSkeleton';

export interface PersonalizedRowProps {
  cardWidth: number;
  isWideScreen: boolean;
  onPressMovie: (movie: MovieSummary) => void;
  onOpenProfile: () => void;
}

export const PersonalizedRow = memo(function PersonalizedRow({
  cardWidth,
  isWideScreen,
  onPressMovie,
  onOpenProfile,
}: PersonalizedRowProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [scrollX, setScrollX] = useState(0);

  const prefsQuery = useUserPreferencesQuery();
  const favoriteGenreIds = useMemo(
    () => prefsQuery.data?.favoriteGenreIds ?? [],
    [prefsQuery.data?.favoriteGenreIds],
  );
  const hasFavoriteGenres = favoriteGenreIds.length > 0;

  const personalizedQuery = usePersonalizedMoviesQuery(favoriteGenreIds);
  const movies = personalizedQuery.data?.results ?? [];

  if (prefsQuery.isLoading) {
    return null;
  }

  if (!hasFavoriteGenres) {
    return (
      <View testID="picked-for-you-cta">
        <Card variant="elevated" style={styles.ctaCard}>
          <View style={styles.ctaRow}>
            <View style={styles.ctaIcon}>
              <Sparkles size={20} color={colors.brand.amber} />
            </View>
            <View style={styles.ctaCopy}>
              <Text variant="label" tone="primary">
                Picked for You
              </Text>
              <Text variant="caption" tone="secondary">
                Pick your favorite genres in Profile to unlock personalized recommendations.
              </Text>
            </View>
            <Button
              label="Personalize"
              variant="secondary"
              fullWidth={false}
              onPress={onOpenProfile}
              testID="picked-for-you-personalize-btn"
            />
          </View>
        </Card>
      </View>
    );
  }

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setScrollX(event.nativeEvent.contentOffset.x);
  };

  const scrollBy = (delta: number) => {
    const nextX = Math.max(0, scrollX + delta);
    scrollRef.current?.scrollTo({ x: nextX, animated: true });
    setScrollX(nextX);
  };

  const showWebChevrons = Platform.OS === 'web' && isWideScreen && movies.length > 0;
  const scrollStep = (cardWidth + spacing.sm) * 3;

  return (
    <View style={styles.section} testID="picked-for-you-row">
      <View style={styles.header}>
        <View style={styles.titleCluster}>
          <Sparkles size={18} color={colors.brand.amber} />
          <Text variant="heading">Picked for You</Text>
        </View>

        <View style={styles.headerActions}>
          {showWebChevrons ? (
            <View style={styles.chevrons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Scroll Picked for You left"
                onPress={() => scrollBy(-scrollStep)}
                style={styles.chevronBtn}
              >
                <ChevronLeft size={16} color={colors.text.primary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Scroll Picked for You right"
                onPress={() => scrollBy(scrollStep)}
                style={styles.chevronBtn}
              >
                <ChevronRight size={16} color={colors.text.primary} />
              </Pressable>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit favorite genres in Profile"
            hitSlop={8}
            onPress={onOpenProfile}
            style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
          >
            <Text variant="caption" tone="coral" style={styles.editText}>
              Edit
            </Text>
          </Pressable>
        </View>
      </View>

      {personalizedQuery.isLoading ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.railContent}
        >
          {[0, 1, 2, 3, 4].map((idx) => (
            <View key={idx} style={{ width: cardWidth }}>
              <MovieCardSkeleton />
            </View>
          ))}
        </ScrollView>
      ) : personalizedQuery.isError ? (
        <View style={styles.errorRow}>
          <ErrorBanner
            message={getDiscoveryErrorMessage(personalizedQuery.error)}
            style={styles.errorBanner}
          />
          <Button
            label="Retry"
            variant="secondary"
            fullWidth={false}
            icon={<RotateCcw size={15} color={colors.text.primary} />}
            onPress={() => void personalizedQuery.refetch()}
          />
        </View>
      ) : movies.length === 0 ? null : (
        <ScrollView
          ref={scrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.railContent}
          onScroll={handleScroll}
          scrollEventThrottle={32}
        >
          {movies.map((movie) => (
            <MovieCard
              key={movie.id}
              movie={movie}
              width={cardWidth}
              onPress={onPressMovie}
              testID={`picked-card-${movie.id}`}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  ctaCard: {
    borderColor: colors.brand.amberBorder,
  },
  ctaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  ctaIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaCopy: {
    flex: 1,
    minWidth: 180,
    gap: 2,
  },
  section: {
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  chevrons: {
    flexDirection: 'row',
    gap: 6,
  },
  chevronBtn: {
    width: 30,
    height: 30,
    borderRadius: radii.pill,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  editText: {
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.7,
  },
  railContent: {
    gap: spacing.sm,
    paddingVertical: 4,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorBanner: {
    flex: 1,
  },
});
