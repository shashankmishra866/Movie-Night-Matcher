import * as Haptics from 'expo-haptics';
import { Heart, Info, X } from 'lucide-react-native';
import { useCallback, useEffect, useMemo } from 'react';
import { Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui/Text';
import type { RoomMovie, VoteDecision } from '@/features/rooms/types';
import { colors, radii, shadows, spacing } from '@/theme';

import { SwipeCard } from './SwipeCard';

const SWIPE_THRESHOLD = 110;
const FLY_OUT_DISTANCE = 560;

export interface SwipeDeckProps {
  currentMovie: RoomMovie;
  nextMovie: RoomMovie | null;
  disabled?: boolean;
  onVote: (movie: RoomMovie, decision: VoteDecision) => void;
  onOpenDetails: (movie: RoomMovie) => void;
}

export function SwipeDeck({
  currentMovie,
  nextMovie,
  disabled = false,
  onVote,
  onOpenDetails,
}: SwipeDeckProps) {
  const { width, height } = useWindowDimensions();
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isAnimating = useSharedValue(false);

  const cardHeight = Math.min(Math.max(height * 0.56, 380), 540);
  const maxCardWidth = Math.min(width - spacing.xl * 2, 420);

  // Reset shared values whenever a new movie enters the front of the deck.
  useEffect(() => {
    translateX.set(0);
    translateY.set(0);
    isAnimating.set(false);
  }, [currentMovie.id, isAnimating, translateX, translateY]);

  const emitVote = useCallback(
    (decision: VoteDecision) => {
      if (Platform.OS !== 'web') {
        void Haptics.impactAsync(
          decision === 'like'
            ? Haptics.ImpactFeedbackStyle.Medium
            : Haptics.ImpactFeedbackStyle.Light,
        );
      }
      isAnimating.set(false);
      onVote(currentMovie, decision);
    },
    [currentMovie, isAnimating, onVote],
  );

  const triggerVote = useCallback(
    (decision: VoteDecision) => {
      if (disabled || isAnimating.get()) return;
      isAnimating.set(true);
      const targetX = decision === 'like' ? FLY_OUT_DISTANCE : -FLY_OUT_DISTANCE;
      translateX.set(
        withTiming(targetX, { duration: 220 }, (finished) => {
          if (finished) {
            scheduleOnRN(emitVote, decision);
          }
        }),
      );
    },
    [disabled, emitVote, isAnimating, translateX],
  );

  // Desktop Web keyboard shortcuts: ArrowLeft = Pass, ArrowRight = Like.
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (disabled) return;
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        triggerVote('like');
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        triggerVote('pass');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [disabled, triggerVote]);

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .enabled(!disabled)
        .onUpdate((event) => {
          translateX.set(event.translationX);
          translateY.set(event.translationY * 0.25);
        })
        .onEnd((event) => {
          if (event.translationX > SWIPE_THRESHOLD) {
            translateX.set(
              withTiming(FLY_OUT_DISTANCE, { duration: 200 }, (finished) => {
                if (finished) {
                  scheduleOnRN(emitVote, 'like');
                }
              }),
            );
          } else if (event.translationX < -SWIPE_THRESHOLD) {
            translateX.set(
              withTiming(-FLY_OUT_DISTANCE, { duration: 200 }, (finished) => {
                if (finished) {
                  scheduleOnRN(emitVote, 'pass');
                }
              }),
            );
          } else {
            translateX.set(withSpring(0, { damping: 16, stiffness: 180 }));
            translateY.set(withSpring(0, { damping: 16, stiffness: 180 }));
          }
        }),
    [disabled, emitVote, translateX, translateY],
  );

  const frontCardStyle = useAnimatedStyle(() => {
    const rotate = interpolate(translateX.value, [-240, 0, 240], [-11, 0, 11]);
    return {
      transform: [
        { translateX: translateX.value },
        { translateY: translateY.value },
        { rotate: `${rotate}deg` },
      ],
    };
  });

  const likeStampStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [20, SWIPE_THRESHOLD], [0, 1]),
  }));

  const passStampStyle = useAnimatedStyle(() => ({
    opacity: interpolate(translateX.value, [-SWIPE_THRESHOLD, -20], [1, 0]),
  }));

  return (
    <View style={styles.wrapper}>
      <View style={[styles.deckArea, { width: maxCardWidth, height: cardHeight }]}>
        {nextMovie ? (
          <View style={styles.nextCardLayer} pointerEvents="none">
            <SwipeCard movie={nextMovie} onOpenDetails={onOpenDetails} cardHeight={cardHeight} />
          </View>
        ) : null}

        <GestureDetector gesture={panGesture}>
          <Animated.View style={[styles.frontCardLayer, frontCardStyle]}>
            <SwipeCard movie={currentMovie} onOpenDetails={onOpenDetails} cardHeight={cardHeight} />

            <Animated.View
              pointerEvents="none"
              style={[styles.stamp, styles.likeStamp, likeStampStyle]}
            >
              <Text variant="heading" tone="success" style={styles.stampText}>
                LIKE
              </Text>
            </Animated.View>

            <Animated.View
              pointerEvents="none"
              style={[styles.stamp, styles.passStamp, passStampStyle]}
            >
              <Text variant="heading" tone="danger" style={styles.stampText}>
                PASS
              </Text>
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      </View>

      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Pass on ${currentMovie.title}`}
          disabled={disabled}
          onPress={() => triggerVote('pass')}
          style={({ pressed }) => [
            styles.circleBtn,
            styles.passBtn,
            pressed && styles.btnPressed,
            disabled && styles.btnDisabled,
          ]}
          testID="vote-pass-button"
        >
          <X size={28} color={colors.text.secondary} strokeWidth={2.6} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Details for ${currentMovie.title}`}
          onPress={() => onOpenDetails(currentMovie)}
          style={({ pressed }) => [styles.smallCircleBtn, pressed && styles.btnPressed]}
          testID="vote-details-button"
        >
          <Info size={20} color={colors.brand.amber} />
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Like ${currentMovie.title}`}
          disabled={disabled}
          onPress={() => triggerVote('like')}
          style={({ pressed }) => [
            styles.circleBtn,
            styles.likeBtn,
            pressed && styles.btnPressed,
            disabled && styles.btnDisabled,
          ]}
          testID="vote-like-button"
        >
          <Heart size={28} color={colors.text.onBrand} fill={colors.text.onBrand} />
        </Pressable>
      </View>

      {Platform.OS === 'web' ? (
        <Text variant="caption" tone="muted" style={styles.hint}>
          Tip: Swipe or press ← Pass / → Like
        </Text>
      ) : (
        <Text variant="caption" tone="muted" style={styles.hint}>
          Swipe left to pass · Swipe right to like
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    gap: spacing.lg,
  },
  deckArea: {
    position: 'relative',
  },
  nextCardLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    transform: [{ scale: 0.95 }, { translateY: 10 }],
    opacity: 0.65,
  },
  frontCardLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  stamp: {
    position: 'absolute',
    top: 68,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 3,
    backgroundColor: 'rgba(11, 13, 18, 0.72)',
  },
  likeStamp: {
    left: spacing.lg,
    borderColor: colors.status.success,
    transform: [{ rotate: '-14deg' }],
  },
  passStamp: {
    right: spacing.lg,
    borderColor: colors.status.danger,
    transform: [{ rotate: '14deg' }],
  },
  stampText: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xl,
  },
  circleBtn: {
    width: 66,
    height: 66,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    ...shadows.card,
  },
  smallCircleBtn: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  passBtn: {
    backgroundColor: colors.background.elevated,
    borderColor: colors.border.strong,
  },
  likeBtn: {
    backgroundColor: colors.brand.coral,
    borderColor: colors.brand.coral,
    ...shadows.glowCoral,
  },
  btnPressed: {
    opacity: 0.85,
    transform: [{ scale: 0.94 }],
  },
  btnDisabled: {
    opacity: 0.45,
  },
  hint: {
    textAlign: 'center',
  },
});
