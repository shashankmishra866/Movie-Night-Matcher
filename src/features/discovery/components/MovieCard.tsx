import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Clapperboard, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import type { MovieSummary } from '../types';

export interface MovieCardProps {
  movie: MovieSummary;
  onPress: (movie: MovieSummary) => void;
  width?: number;
  testID?: string;
}

export function MovieCard({ movie, onPress, width, testID }: MovieCardProps) {
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(Boolean(movie.posterUrl));
  const [isHovered, setIsHovered] = useState(false);

  const hasRating = movie.voteAverage > 0;
  const showImage = Boolean(movie.posterUrl) && !imageError;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${movie.title}${movie.releaseYear ? `, ${movie.releaseYear}` : ''}${hasRating ? `, rated ${movie.voteAverage.toFixed(1)}` : ''}`}
      onPress={() => onPress(movie)}
      onHoverIn={Platform.OS === 'web' ? () => setIsHovered(true) : undefined}
      onHoverOut={Platform.OS === 'web' ? () => setIsHovered(false) : undefined}
      testID={testID ?? `movie-card-${movie.id}`}
      style={({ pressed }) => [
        width !== undefined ? { width } : styles.flexContainer,
        styles.webTransition,
        isHovered && styles.hovered,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.posterFrame, isHovered && styles.posterFrameHovered]}>
        {showImage ? (
          <>
            {imageLoading ? <View style={styles.loadingPlaceholder} /> : null}
            <Image
              source={{ uri: movie.posterUrl! }}
              style={styles.poster}
              contentFit="cover"
              transition={220}
              cachePolicy="memory-disk"
              onLoadEnd={() => setImageLoading(false)}
              onError={() => {
                setImageLoading(false);
                setImageError(true);
              }}
            />
          </>
        ) : (
          <View style={styles.placeholder}>
            <LinearGradient
              colors={[colors.background.elevated, colors.background.surface]}
              style={styles.fillAbsolute}
            />
            <Clapperboard size={32} color={colors.text.muted} strokeWidth={1.6} />
            <Text variant="caption" tone="muted" numberOfLines={2} style={styles.placeholderTitle}>
              {movie.title}
            </Text>
          </View>
        )}

        <LinearGradient colors={['transparent', 'rgba(11, 13, 18, 0.92)']} style={styles.scrim} />

        {hasRating ? (
          <View style={styles.ratingBadge}>
            <Star size={11} color={colors.brand.amber} fill={colors.brand.amber} />
            <Text variant="caption" tone="amber" style={styles.ratingText}>
              {movie.voteAverage.toFixed(1)}
            </Text>
          </View>
        ) : null}

        <View style={styles.posterMeta}>
          <Text variant="label" tone="primary" numberOfLines={2} style={styles.title}>
            {movie.title}
          </Text>
          {movie.releaseYear ? (
            <Text variant="caption" tone="secondary">
              {movie.releaseYear}
            </Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flexContainer: {
    flex: 1,
  },
  webTransition:
    Platform.OS === 'web'
      ? ({
          cursor: 'pointer',
          transitionProperty: 'transform, opacity',
          transitionDuration: '180ms',
          transitionTimingFunction: 'ease-out',
        } as unknown as object)
      : {},
  hovered: {
    transform: [{ scale: 1.035 }],
    zIndex: 10,
  },
  pressed: {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
  },
  posterFrame: {
    aspectRatio: 2 / 3,
    borderRadius: radii.md,
    overflow: 'hidden',
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    justifyContent: 'flex-end',
  },
  posterFrameHovered: {
    borderColor: colors.brand.coralBorder,
    shadowColor: colors.brand.coral,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 10,
  },
  fillAbsolute: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  poster: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  loadingPlaceholder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background.higher,
  },
  placeholder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.md,
    backgroundColor: colors.background.surface,
  },
  placeholderTitle: {
    textAlign: 'center',
  },
  scrim: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '56%',
  },
  ratingBadge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(11, 13, 18, 0.84)',
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  ratingText: {
    fontWeight: '700',
  },
  posterMeta: {
    padding: spacing.sm,
    gap: 2,
  },
  title: {
    fontWeight: '700',
    lineHeight: 18,
  },
});
