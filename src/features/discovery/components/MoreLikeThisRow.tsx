import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { memo, useRef, useState, type ComponentRef } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import type { MovieSummary } from '../types';
import { MovieCard } from './MovieCard';

export interface MoreLikeThisRowProps {
  recommendations: readonly MovieSummary[];
  cardWidth: number;
  isWideScreen: boolean;
  onPressMovie: (movie: MovieSummary) => void;
}

export const MoreLikeThisRow = memo(function MoreLikeThisRow({
  recommendations,
  cardWidth,
  isWideScreen,
  onPressMovie,
}: MoreLikeThisRowProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [scrollX, setScrollX] = useState(0);

  if (recommendations.length === 0) {
    return null;
  }

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setScrollX(event.nativeEvent.contentOffset.x);
  };

  const scrollBy = (delta: number) => {
    const nextX = Math.max(0, scrollX + delta);
    scrollRef.current?.scrollTo({ x: nextX, animated: true });
    setScrollX(nextX);
  };

  const showWebChevrons = Platform.OS === 'web' && isWideScreen;
  const scrollStep = (cardWidth + spacing.sm) * 3;

  return (
    <View style={styles.section} testID="more-like-this-row">
      <View style={styles.header}>
        <Text variant="heading" style={styles.title}>
          More Like This
        </Text>

        {showWebChevrons ? (
          <View style={styles.chevrons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scroll More Like This left"
              onPress={() => scrollBy(-scrollStep)}
              style={styles.chevronBtn}
            >
              <ChevronLeft size={16} color={colors.text.primary} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Scroll More Like This right"
              onPress={() => scrollBy(scrollStep)}
              style={styles.chevronBtn}
            >
              <ChevronRight size={16} color={colors.text.primary} />
            </Pressable>
          </View>
        ) : null}
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.railContent}
        onScroll={handleScroll}
        scrollEventThrottle={32}
      >
        {recommendations.map((movie) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            width={cardWidth}
            onPress={onPressMovie}
            testID={`rec-card-${movie.id}`}
          />
        ))}
      </ScrollView>
    </View>
  );
});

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
  railContent: {
    gap: spacing.sm,
    paddingVertical: 4,
  },
});
