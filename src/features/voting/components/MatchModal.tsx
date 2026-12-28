import { Sparkles, Trophy } from 'lucide-react-native';
import { Modal, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import type { RoomMatch } from '@/features/rooms/types';
import { colors, radii, spacing } from '@/theme';

export interface MatchModalProps {
  match: RoomMatch | null;
  onKeepSwiping: () => void;
  onViewMatches: () => void;
}

export function MatchModal({ match, onKeepSwiping, onViewMatches }: MatchModalProps) {
  if (!match) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onKeepSwiping}>
      <View style={styles.backdrop}>
        <Card variant="highlighted" style={styles.modalCard}>
          <View style={styles.iconCircle}>
            <Sparkles size={30} color={colors.brand.amber} />
          </View>

          <Text variant="caption" tone="amber" style={styles.kicker}>
            {match.matchType === 'unanimous' ? 'UNANIMOUS MATCH' : 'GROUP MATCH'}
          </Text>

          <Text variant="title" style={styles.title}>
            It&apos;s a Match!
          </Text>

          <Text variant="heading" tone="coral" style={styles.movieTitle}>
            {match.title}
          </Text>

          <View style={styles.progressPill}>
            <Trophy size={14} color={colors.brand.amber} />
            <Text variant="caption" tone="amber" style={styles.progressText}>
              {match.likeCount} / {match.activeParticipantsAtMatch} liked (needed{' '}
              {match.requiredVotes})
            </Text>
          </View>

          <View style={styles.actions}>
            <Button
              label="View Matches"
              onPress={onViewMatches}
              testID="match-modal-view-matches"
            />
            <Button
              label="Keep Swiping"
              variant="secondary"
              onPress={onKeepSwiping}
              testID="match-modal-keep-swiping"
            />
          </View>
        </Card>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 13, 18, 0.86)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.xl,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxs,
  },
  kicker: {
    letterSpacing: 1.8,
    fontWeight: '800',
  },
  title: {
    textAlign: 'center',
  },
  movieTitle: {
    textAlign: 'center',
  },
  progressPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.default,
  },
  progressText: {
    fontWeight: '700',
  },
  actions: {
    width: '100%',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
});
