import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Clapperboard, Info, Star } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { RoomMovie } from '@/features/rooms/types';
import { colors, radii, shadows, spacing } from '@/theme';

export interface SwipeCardProps {
  movie: RoomMovie;
  onOpenDetails: (movie: RoomMovie) => void;
  cardHeight: number;
}

export function SwipeCard({ movie, onOpenDetails, cardHeight }: SwipeCardProps) {
  const imageUri = movie.posterUrl ?? movie.backdropUrl;
  const cardKey = `${movie.id}:${imageUri ?? ''}`;
  const [imageState, setImageState] = useState<{
    key: string;
    error: boolean;
    loading: boolean;
  }>({
    key: cardKey,
    error: false,
    loading: Boolean(imageUri),
  });

  const isCurrent = imageState.key === cardKey;
  const imageError = isCurrent ? imageState.error : false;
  const imageLoading = isCurrent ? imageState.loading : Boolean(imageUri);

  const showImage = Boolean(imageUri) && !imageError;

  return (
    <View style={[styles.card, { height: cardHeight }]} testID={`swipe-card-${movie.id}`}>
      {showImage ? (
        <>
          {imageLoading ? <View style={styles.loadingFill} /> : null}
          <Image
            source={{ uri: imageUri! }}
            style={styles.fillAbsolute}
            contentFit="cover"
            transition={220}
            cachePolicy="memory-disk"
            onLoadEnd={() => setImageState({ key: cardKey, error: false, loading: false })}
            onError={() => setImageState({ key: cardKey, error: true, loading: false })}
          />
        </>
      ) : (
        <View style={styles.fallback}>
          <LinearGradient
            colors={['#1E1B24', '#13161F', '#0B0D12']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.fillAbsolute}
          />
          <Clapperboard size={64} color="rgba(229, 72, 77, 0.28)" strokeWidth={1.3} />
        </View>
      )}

      <LinearGradient
        colors={['transparent', 'rgba(11, 13, 18, 0.65)', 'rgba(11, 13, 18, 0.96)']}
        locations={[0.35, 0.66, 1]}
        style={styles.fillAbsolute}
      />

      <View style={styles.topRow}>
        {movie.voteAverage > 0 ? (
          <View style={styles.ratingBadge}>
            <Star size={14} color={colors.brand.amber} fill={colors.brand.amber} />
            <Text variant="label" tone="amber">
              {movie.voteAverage.toFixed(1)}
            </Text>
          </View>
        ) : (
          <View />
        )}

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View details for ${movie.title}`}
          hitSlop={10}
          onPress={() => onOpenDetails(movie)}
          style={styles.detailsBtn}
          testID="swipe-card-details-button"
        >
          <Info size={18} color={colors.text.primary} />
        </Pressable>
      </View>

      <View style={styles.infoBlock}>
        <Text variant="title" numberOfLines={2}>
          {movie.title}
        </Text>
        {movie.releaseYear ? (
          <Text variant="bodySmall" tone="amber">
            {movie.releaseYear}
          </Text>
        ) : null}
        {movie.overview ? (
          <Text variant="bodySmall" tone="secondary" numberOfLines={4} style={styles.overview}>
            {movie.overview}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.default,
    justifyContent: 'space-between',
    ...shadows.elevated,
  },
  fillAbsolute: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  loadingFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.background.elevated,
  },
  fallback: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 120,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(11, 13, 18, 0.85)',
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  detailsBtn: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(11, 13, 18, 0.78)',
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoBlock: {
    padding: spacing.lg,
    gap: 6,
  },
  overview: {
    lineHeight: 20,
  },
});
