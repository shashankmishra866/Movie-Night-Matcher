import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

import type { RoomStatus } from '../types';

export interface RoomStatusBadgeProps {
  status: RoomStatus;
  testID?: string;
}

const STATUS_CONFIG: Record<
  RoomStatus,
  {
    label: string;
    bg: string;
    border: string;
    textTone: 'amber' | 'success' | 'secondary' | 'danger';
  }
> = {
  lobby: {
    label: 'LOBBY',
    bg: colors.brand.amberSoft,
    border: colors.brand.amberBorder,
    textTone: 'amber',
  },
  voting: {
    label: 'VOTING OPEN',
    bg: colors.status.successSoft,
    border: colors.status.successBorder,
    textTone: 'success',
  },
  closed: {
    label: 'CLOSED',
    bg: colors.background.higher,
    border: colors.border.default,
    textTone: 'secondary',
  },
  expired: {
    label: 'EXPIRED',
    bg: colors.status.dangerSoft,
    border: colors.status.dangerBorder,
    textTone: 'danger',
  },
};

export function RoomStatusBadge({ status, testID }: RoomStatusBadgeProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <View
      testID={testID ?? `room-status-${status}`}
      style={[styles.badge, { backgroundColor: cfg.bg, borderColor: cfg.border }]}
    >
      <Text variant="caption" tone={cfg.textTone} style={styles.text}>
        {cfg.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  text: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
});
