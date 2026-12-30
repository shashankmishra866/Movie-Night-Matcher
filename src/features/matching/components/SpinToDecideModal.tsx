import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { Clapperboard, Dices, ExternalLink, Star, Trophy, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import { pickSpinWinner, type SpinCandidate, type SpinPool } from '../spin';

export interface SpinToDecideModalProps {
  visible: boolean;
  pool: SpinPool;
  onClose: () => void;
  onOpenMovie: (movieId: number) => void;
}

const SPIN_DURATION_MS = 1200;
const SPIN_TICK_MS = 95;

function triggerHaptic(kind: 'tick' | 'win'): void {
  if (Platform.OS === 'web') {
    return;
  }
  const action =
    kind === 'win'
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  void action.catch(() => {});
}

export function SpinToDecideModal({ visible, pool, onClose, onOpenMovie }: SpinToDecideModalProps) {
  const [spinning, setSpinning] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(pool.candidates.length > 0 ? 0 : -1);
  const [winner, setWinner] = useState<SpinCandidate | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = () => {
    if (timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopTimer();
    };
  }, []);

  const handleClose = () => {
    stopTimer();
    setSpinning(false);
    onClose();
  };

  const handleSpin = () => {
    if (spinning || pool.candidates.length === 0) {
      return;
    }
    stopTimer();
    setWinner(null);
    setSpinning(true);

    const { winner: picked, index: pickedIndex } = pickSpinWinner(pool.candidates);
    const totalTicks = Math.max(8, Math.round(SPIN_DURATION_MS / SPIN_TICK_MS));
    let tick = 0;

    timerRef.current = setInterval(() => {
      tick += 1;
      if (tick >= totalTicks) {
        stopTimer();
        setActiveIndex(pickedIndex);
        setWinner(picked);
        setSpinning(false);
        triggerHaptic('win');
        return;
      }
      setActiveIndex(tick % pool.candidates.length);
      if (tick % 3 === 0) {
        triggerHaptic('tick');
      }
    }, SPIN_TICK_MS);
  };

  const displayed =
    winner ??
    (activeIndex >= 0 ? pool.candidates[activeIndex] : null) ??
    pool.candidates[0] ??
    null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} testID="spin-to-decide-modal">
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Dices size={20} color={colors.brand.amber} />
              <Text variant="heading">Spin to Decide</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Spin to Decide"
              onPress={handleClose}
              style={styles.closeBtn}
              testID="spin-close-button"
            >
              <X size={18} color={colors.text.secondary} />
            </Pressable>
          </View>

          {pool.poolType === 'empty' || !displayed ? (
            <View style={styles.emptyBox} testID="spin-empty-state">
              <Clapperboard size={34} color={colors.text.muted} />
              <Text variant="heading">No picks ready yet</Text>
              <Text variant="bodySmall" tone="secondary" style={styles.centerText}>
                Swipe a few movies first so there are confirmed matches or ranked fallback picks to
                choose from.
              </Text>
              <Button label="Close" variant="secondary" onPress={handleClose} />
            </View>
          ) : (
            <>
              <Text variant="caption" tone="secondary" style={styles.subtitle}>
                {pool.poolType === 'matches'
                  ? `Choosing from ${pool.candidates.length} confirmed group ${pool.candidates.length === 1 ? 'match' : 'matches'}.`
                  : `No confirmed matches yet — choosing from top ${pool.candidates.length} ranked fallback ${pool.candidates.length === 1 ? 'pick' : 'picks'}.`}
              </Text>

              <View
                style={[styles.spotlightCard, (winner || spinning) && styles.spotlightActive]}
                testID="spin-spotlight-card"
              >
                <View style={styles.posterWrap}>
                  {displayed.posterUrl ? (
                    <Image
                      source={{ uri: displayed.posterUrl }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                    />
                  ) : (
                    <Clapperboard size={28} color={colors.text.muted} />
                  )}
                </View>

                <View style={styles.movieCopy}>
                  {winner ? (
                    <View style={styles.winnerPill}>
                      <Trophy size={12} color={colors.brand.amber} />
                      <Text variant="caption" tone="amber" style={styles.winnerPillText}>
                        TONIGHT&apos;S PICK
                      </Text>
                    </View>
                  ) : null}
                  <Text variant="heading" numberOfLines={2}>
                    {displayed.title}
                  </Text>
                  <View style={styles.metaRow}>
                    {displayed.releaseYear ? (
                      <Text variant="caption" tone="secondary">
                        {displayed.releaseYear}
                      </Text>
                    ) : null}
                    {displayed.voteAverage > 0 ? (
                      <View style={styles.ratingRow}>
                        <Star size={12} color={colors.brand.amber} fill={colors.brand.amber} />
                        <Text variant="caption" tone="amber" style={styles.boldText}>
                          {displayed.voteAverage.toFixed(1)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </View>
              </View>

              <View style={styles.actions}>
                <Button
                  label={winner ? 'Spin Again' : 'Spin'}
                  loading={spinning}
                  onPress={handleSpin}
                  icon={<Dices size={18} color={colors.text.onBrand} />}
                  testID="spin-action-button"
                />
                {winner ? (
                  <Button
                    label="Open Movie"
                    variant="secondary"
                    onPress={() => {
                      const targetId = winner.movieId;
                      handleClose();
                      onOpenMovie(targetId);
                    }}
                    icon={<ExternalLink size={17} color={colors.brand.amber} />}
                    testID="spin-open-movie-button"
                  />
                ) : null}
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.background.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.background.surface,
    borderRadius: radii.xl,
    borderWidth: 1,
    borderColor: colors.border.default,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    lineHeight: 18,
  },
  spotlightCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    borderRadius: radii.lg,
    backgroundColor: colors.background.elevated,
    borderWidth: 2,
    borderColor: colors.border.subtle,
  },
  spotlightActive: {
    borderColor: colors.brand.amber,
    backgroundColor: '#1F1B14',
    shadowColor: colors.brand.amber,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
  posterWrap: {
    width: 72,
    height: 108,
    borderRadius: radii.sm,
    overflow: 'hidden',
    backgroundColor: colors.background.higher,
    alignItems: 'center',
    justifyContent: 'center',
  },
  movieCopy: {
    flex: 1,
    gap: 6,
  },
  winnerPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  winnerPillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  boldText: {
    fontWeight: '700',
  },
  actions: {
    gap: spacing.xs,
  },
  emptyBox: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
  centerText: {
    textAlign: 'center',
  },
});
