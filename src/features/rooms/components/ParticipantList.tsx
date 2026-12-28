import { Crown, UserRound, Users } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import type { RoomParticipant } from '../types';

export interface ParticipantListProps {
  participants: RoomParticipant[];
  activeCount: number;
  maxParticipants: number;
  currentUid: string | null;
  movieCount: number;
}

export function ParticipantList({
  participants,
  activeCount,
  maxParticipants,
  currentUid,
  movieCount,
}: ParticipantListProps) {
  const activeParticipants = participants.filter((p) => p.status === 'active');

  return (
    <Card variant="default" style={styles.card}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Users size={18} color={colors.brand.amber} />
          <Text variant="heading">Participants</Text>
        </View>
        <View style={styles.countPill} testID="participant-count-pill">
          <Text variant="caption" tone="amber" style={styles.countText}>
            {activeCount} / {maxParticipants}
          </Text>
        </View>
      </View>

      {activeParticipants.length === 0 ? (
        <Text variant="bodySmall" tone="muted">
          No active participants yet.
        </Text>
      ) : (
        <View style={styles.list}>
          {activeParticipants.map((member) => {
            const isHost = member.role === 'host';
            const isYou = member.uid === currentUid;
            return (
              <View key={member.uid} style={styles.row}>
                <View style={[styles.avatar, isHost && styles.avatarHost]}>
                  {isHost ? (
                    <Crown size={16} color={colors.brand.amber} />
                  ) : (
                    <UserRound size={16} color={colors.text.secondary} />
                  )}
                </View>

                <View style={styles.meta}>
                  <View style={styles.nameRow}>
                    <Text variant="bodySmall" tone="primary" style={styles.name} numberOfLines={1}>
                      {member.displayName}
                      {isYou ? ' (You)' : ''}
                    </Text>
                    {isHost ? (
                      <View style={styles.rolePill}>
                        <Text variant="caption" tone="amber" style={styles.roleText}>
                          HOST
                        </Text>
                      </View>
                    ) : null}
                    {member.isAnonymous ? (
                      <View style={styles.guestPill}>
                        <Text variant="caption" tone="muted" style={styles.roleText}>
                          GUEST
                        </Text>
                      </View>
                    ) : null}
                  </View>
                  <Text variant="caption" tone="muted">
                    {movieCount > 0
                      ? `${member.votedCount} / ${movieCount} voted`
                      : `${member.votedCount} voted`}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  countPill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  countText: {
    fontWeight: '700',
  },
  list: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHost: {
    borderColor: colors.brand.amberBorder,
    backgroundColor: colors.brand.amberSoft,
  },
  meta: {
    flex: 1,
    gap: 2,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  name: {
    fontWeight: '600',
    flexShrink: 1,
  },
  rolePill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.xs,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  guestPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radii.xs,
    backgroundColor: colors.background.higher,
  },
  roleText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
});
