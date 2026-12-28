import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Clapperboard, Info, Star } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import type { MovieDataSource, MovieSummary } from '../types';

export interface FeaturedHeroProps {
  movie: MovieSummary;
  source?: MovieDataSource;
  isWideScreen: boolean;
  onViewDetails: (movie: MovieSummary) => void;
}

export function FeaturedHero({ movie, source, isWideScreen, onViewDetails }: FeaturedHeroProps) {
  const [imageError, setImageError] = useState(false);
  const [imageLoading, setImageLoading] = useState(Boolean(movie.backdropUrl ?? movie.posterUrl));

  const heroUri = movie.backdropUrl ?? movie.posterUrl;
  const showImage = Boolean(heroUri) && !imageError;

  return (
    <View style={[styles.container, isWideScreen ? styles.containerWide : styles.containerMobile]}>
      {showImage ? (
        <>
          {imageLoading ? <View style={styles.loadingFill} /> : null}
          <Image
            source={{ uri: heroUri! }}
            style={styles.fillAbsolute}
            contentFit="cover"
            transition={300}
            cachePolicy="memory-disk"
            onLoadEnd={() => setImageLoading(false)}
            onError={() => {
              setImageLoading(false);
              setImageError(true);
            }}
          />
        </>
      ) : (
        <View style={styles.fallbackBackdrop}>
          <LinearGradient
            colors={['#1E1B24', '#13161F', '#0B0D12']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.fillAbsolute}
          />
          <Clapperboard
            size={isWideScreen ? 120 : 84}
            color="rgba(229, 72, 77, 0.14)"
            strokeWidth={1.2}
            style={styles.watermarkIcon}
          />
        </View>
      )}

      {/* Vertical bottom fade into obsidian canvas */}
      <LinearGradient
        colors={['rgba(11, 13, 18, 0.15)', 'rgba(11, 13, 18, 0.55)', colors.background.canvas]}
        locations={[0, 0.55, 1]}
        style={styles.fillAbsolute}
      />

      {/* Horizontal left scrim on wide screens for Netflix-style readability */}
      {isWideScreen ? (
        <LinearGradient
          colors={['rgba(11, 13, 18, 0.9)', 'rgba(11, 13, 18, 0.45)', 'transparent']}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 0.72, y: 0.5 }}
          style={styles.fillAbsolute}
        />
      ) : null}

      <View style={[styles.content, isWideScreen && styles.contentWide]}>
        <View style={styles.pillRow}>
          <View style={styles.featuredPill}>
            <Text variant="caption" tone="coral" style={styles.pillLabel}>
              FEATURED TONIGHT
            </Text>
          </View>
          {source === 'fixture' ? (
            <View style={styles.fixturePill}>
              <Text variant="caption" tone="amber" style={styles.pillLabel}>
                SAMPLE DATA
              </Text>
            </View>
          ) : null}
        </View>

        <Text
          variant="display"
          numberOfLines={2}
          style={[styles.title, isWideScreen && styles.titleWide]}
        >
          {movie.title}
        </Text>

        <View style={styles.metaRow}>
          {movie.voteAverage > 0 ? (
            <View style={styles.ratingBadge}>
              <Star size={13} color={colors.brand.amber} fill={colors.brand.amber} />
              <Text variant="label" tone="amber">
                {movie.voteAverage.toFixed(1)}
              </Text>
            </View>
          ) : null}
          {movie.releaseYear ? (
            <Text variant="bodySmall" tone="secondary">
              {movie.releaseYear}
            </Text>
          ) : null}
        </View>

        {movie.overview ? (
          <Text
            variant="bodySmall"
            tone="secondary"
            numberOfLines={isWideScreen ? 3 : 2}
            style={[styles.overview, isWideScreen && styles.overviewWide]}
          >
            {movie.overview}
          </Text>
        ) : null}

        <View style={styles.actions}>
          <Button
            label="View Details"
            fullWidth={false}
            icon={<Info size={18} color={colors.text.onBrand} />}
            onPress={() => onViewDetails(movie)}
            style={styles.ctaButton}
            testID="featured-hero-details-button"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radii.xl,
    overflow: 'hidden',
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    justifyContent: 'flex-end',
  },
  containerMobile: {
    minHeight: 340,
  },
  containerWide: {
    minHeight: 440,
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
  fallbackBackdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  watermarkIcon: {
    marginRight: spacing.xl,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.xs,
  },
  contentWide: {
    padding: spacing.xxl,
    maxWidth: 620,
    gap: spacing.sm,
  },
  pillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  featuredPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.coralSoft,
    borderWidth: 1,
    borderColor: colors.brand.coralBorder,
  },
  fixturePill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  pillLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
  },
  titleWide: {
    fontSize: 42,
    lineHeight: 48,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  overview: {
    maxWidth: 480,
  },
  overviewWide: {
    fontSize: 15,
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    paddingTop: spacing.xs,
  },
  ctaButton: {
    minWidth: 168,
  },
});
