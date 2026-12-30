import { Image } from 'expo-image';
import {
  Bookmark,
  BookmarkCheck,
  Clapperboard,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trophy,
} from 'lucide-react-native';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

export interface MatchCardProps {
  movieId: number;
  title: string;
  posterUrl: string | null;
  releaseYear: number | null;
  voteAverage: number;
  likeCount: number;
  passCount: number;
  requiredVotes: number;
  activeCount: number;
  badgeLabel: string;
  isConfirmedMatch: boolean;
  rank?: number;
  inWatchlist?: boolean;
  watchlistBusy?: boolean;
  onToggleWatchlist?: (movieId: number) => void;
  onPress: (movieId: number) => void;
}

/**
 * Displays aggregate group match or ranked fallback results.
 * Never displays individual voter UIDs or secret ballots.
 */
export const MatchCard = memo(function MatchCard({
  movieId,
  title,
  posterUrl,
  releaseYear,
  voteAverage,
  likeCount,
  passCount,
  requiredVotes,
  activeCount,
  badgeLabel,
  isConfirmedMatch,
  rank,
  inWatchlist = false,
  watchlistBusy = false,
  onToggleWatchlist,
  onPress,
}: MatchCardProps) {
  const [imageError, setImageError] = useState(false);
  const progressRatio = requiredVotes > 0 ? Math.min(1, Math.max(0, likeCount / requiredVotes)) : 0;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${likeCount} likes of ${requiredVotes} needed`}
      onPress={() => onPress(movieId)}
      style={({ pressed }) => [
        styles.card,
        isConfirmedMatch && styles.cardConfirmed,
        pressed && styles.pressed,
      ]}
      testID={`match-card-${movieId}`}
    >
      <View style={styles.posterWrap}>
        {posterUrl && !imageError ? (
          <Image
            source={{ uri: posterUrl }}
            style={styles.poster}
            contentFit="cover"
            cachePolicy="memory-disk"
            onError={() => setImageError(true)}
          />
        ) : (
          <View style={styles.posterFallback}>
            <Clapperboard size={22} color={colors.text.muted} />
          </View>
        )}
        {rank !== undefined ? (
          <View style={styles.rankBadge}>
            <Text variant="caption" tone="onBrand" style={styles.rankText}>
              #{rank}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.topRow}>
          <View
            style={[
              styles.typePill,
              isConfirmedMatch ? styles.typePillConfirmed : styles.typePillFallback,
            ]}
          >
            {isConfirmedMatch ? <Trophy size={11} color={colors.brand.amber} /> : null}
            <Text
              variant="caption"
              tone={isConfirmedMatch ? 'amber' : 'secondary'}
              style={styles.typeText}
            >
              {badgeLabel}
            </Text>
          </View>

          <View style={styles.topRight}>
            {voteAverage > 0 ? (
              <View style={styles.ratingRow}>
                <Star size={12} color={colors.brand.amber} fill={colors.brand.amber} />
                <Text variant="caption" tone="amber" style={styles.ratingText}>
                  {voteAverage.toFixed(1)}
                </Text>
              </View>
            ) : null}

            {onToggleWatchlist ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  inWatchlist ? `Remove ${title} from watchlist` : `Save ${title} to watchlist`
                }
                disabled={watchlistBusy}
                hitSlop={6}
                onPress={(event) => {
                  event.stopPropagation?.();
                  onToggleWatchlist(movieId);
                }}
                style={({ pressed }) => [
                  styles.bookmarkBtn,
                  inWatchlist && styles.bookmarkBtnActive,
                  pressed && styles.pressed,
                  watchlistBusy && styles.disabled,
                ]}
                testID={`match-watchlist-${movieId}`}
              >
                {inWatchlist ? (
                  <BookmarkCheck size={14} color={colors.brand.amber} />
                ) : (
                  <Bookmark size={14} color={colors.text.secondary} />
                )}
              </Pressable>
            ) : null}
          </View>
        </View>

        <Text variant="heading" numberOfLines={2} style={styles.title}>
          {title}
        </Text>
        {releaseYear ? (
          <Text variant="caption" tone="muted">
            {releaseYear}
          </Text>
        ) : null}

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round(progressRatio * 100)}%` },
              isConfirmedMatch && styles.progressFillConfirmed,
            ]}
          />
        </View>

        <View style={styles.countsRow}>
          <View style={styles.countChip}>
            <ThumbsUp size={12} color={colors.status.success} />
            <Text variant="caption" tone="success">
              {likeCount}
            </Text>
          </View>
          <View style={styles.countChip}>
            <ThumbsDown size={12} color={colors.text.muted} />
            <Text variant="caption" tone="muted">
              {passCount}
            </Text>
          </View>
          <Text variant="caption" tone="secondary" style={styles.neededText}>
            {isConfirmedMatch
              ? `${likeCount}/${activeCount} liked`
              : `${likeCount}/${requiredVotes} needed`}
          </Text>
        </View>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.md,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    borderRadius: radii.lg,
    padding: spacing.sm,
  },
  cardConfirmed: {
    borderColor: colors.brand.amberBorder,
    backgroundColor: '#16171E',
  },
  pressed: {
    opacity: 0.88,
  },
  posterWrap: {
    width: 78,
    height: 116,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: colors.background.elevated,
  },
  poster: {
    width: '100%',
    height: '100%',
  },
  posterFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.xs,
    backgroundColor: 'rgba(11, 13, 18, 0.88)',
  },
  rankText: {
    fontSize: 10,
    fontWeight: '800',
  },
  body: {
    flex: 1,
    gap: 5,
    justifyContent: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  typePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  typePillConfirmed: {
    backgroundColor: colors.brand.amberSoft,
    borderColor: colors.brand.amberBorder,
  },
  typePillFallback: {
    backgroundColor: colors.background.elevated,
    borderColor: colors.border.subtle,
  },
  typeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bookmarkBtn: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookmarkBtnActive: {
    backgroundColor: colors.brand.amberSoft,
    borderColor: colors.brand.amberBorder,
  },
  disabled: {
    opacity: 0.45,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    fontWeight: '700',
  },
  title: {
    fontSize: 17,
    lineHeight: 22,
  },
  progressTrack: {
    height: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.background.higher,
    overflow: 'hidden',
    marginTop: 2,
  },
  progressFill: {
    height: '100%',
    backgroundColor: colors.brand.coral,
    borderRadius: radii.pill,
  },
  progressFillConfirmed: {
    backgroundColor: colors.brand.amber,
  },
  countsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  countChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  neededText: {
    marginLeft: 'auto',
    fontWeight: '600',
  },
});
