import { StyleSheet, View } from 'react-native';

import { colors, radii, spacing } from '@/theme';

export function MovieCardSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.badge} />
      <View style={styles.meta}>
        <View style={styles.titleBar} />
        <View style={styles.yearBar} />
      </View>
    </View>
  );
}

export function MovieGridSkeleton({ count = 6 }: { count?: number }) {
  const rows: number[][] = [];
  for (let i = 0; i < count; i += 2) {
    rows.push(i + 1 < count ? [i, i + 1] : [i]);
  }

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row.map((idx) => (
            <MovieCardSkeleton key={idx} />
          ))}
          {row.length === 1 ? <View style={styles.spacer} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  spacer: {
    flex: 1,
  },
  card: {
    flex: 1,
    aspectRatio: 2 / 3,
    borderRadius: radii.md,
    backgroundColor: colors.background.surface,
    borderWidth: 1,
    borderColor: colors.border.subtle,
    padding: spacing.sm,
    justifyContent: 'space-between',
  },
  badge: {
    alignSelf: 'flex-end',
    width: 46,
    height: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
  },
  meta: {
    gap: 6,
  },
  titleBar: {
    width: '78%',
    height: 14,
    borderRadius: radii.xs,
    backgroundColor: colors.background.elevated,
  },
  yearBar: {
    width: '36%',
    height: 10,
    borderRadius: radii.xs,
    backgroundColor: colors.background.elevated,
  },
});
