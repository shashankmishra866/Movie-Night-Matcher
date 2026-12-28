import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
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
import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import { getDiscoveryErrorMessage } from '../errors';
import { useMovieListQuery } from '../hooks';
import type { MovieListCategory, MovieSummary } from '../types';
import { MovieCard } from './MovieCard';
import { MovieCardSkeleton } from './MovieCardSkeleton';

export interface MovieRowProps {
  category: MovieListCategory;
  title: string;
  cardWidth: number;
  isWideScreen: boolean;
  onPressMovie: (movie: MovieSummary) => void;
  onSeeAll: (category: MovieListCategory) => void;
}

export function MovieRow({
  category,
  title,
  cardWidth,
  isWideScreen,
  onPressMovie,
  onSeeAll,
}: MovieRowProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [scrollX, setScrollX] = useState(0);
  const query = useMovieListQuery(category);
  const movies = query.data?.results ?? [];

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
    <View style={styles.section}>
      <View style={styles.header}>
        <Text variant="heading" style={styles.title}>
          {title}
        </Text>

        <View style={styles.headerActions}>
          {showWebChevrons ? (
            <View style={styles.chevrons}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Scroll ${title} left`}
                onPress={() => scrollBy(-scrollStep)}
                style={styles.chevronBtn}
              >
                <ChevronLeft size={16} color={colors.text.primary} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Scroll ${title} right`}
                onPress={() => scrollBy(scrollStep)}
                style={styles.chevronBtn}
              >
                <ChevronRight size={16} color={colors.text.primary} />
              </Pressable>
            </View>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`See all ${title}`}
            hitSlop={8}
            onPress={() => onSeeAll(category)}
            style={({ pressed }) => [styles.seeAllBtn, pressed && styles.pressed]}
            testID={`see-all-${category}`}
          >
            <Text variant="caption" tone="coral" style={styles.seeAllText}>
              See All
            </Text>
          </Pressable>
        </View>
      </View>

      {query.isLoading ? (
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
      ) : query.isError ? (
        <View style={styles.errorRow}>
          <ErrorBanner message={getDiscoveryErrorMessage(query.error)} style={styles.errorBanner} />
          <Button
            label="Retry"
            variant="secondary"
            fullWidth={false}
            icon={<RotateCcw size={15} color={colors.text.primary} />}
            onPress={() => void query.refetch()}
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
              testID={`row-${category}-card-${movie.id}`}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  title: {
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
  seeAllBtn: {
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  seeAllText: {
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
