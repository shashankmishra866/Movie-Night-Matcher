import { Clapperboard, Sparkles } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

export interface AuthHeaderProps {
  title: string;
  subtitle: string;
}

export function AuthHeader({ title, subtitle }: AuthHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.badge}>
        <Clapperboard size={28} color={colors.brand.coral} strokeWidth={2.2} />
        <View style={styles.sparkle}>
          <Sparkles size={12} color={colors.brand.amber} strokeWidth={2.5} />
        </View>
      </View>

      <View style={styles.wordmarkRow}>
        <Text variant="caption" tone="amber" style={styles.kicker}>
          MOVIE NIGHT MATCHER
        </Text>
      </View>

      <Text variant="title" style={styles.title}>
        {title}
      </Text>
      <Text variant="bodySmall" tone="secondary" style={styles.subtitle}>
        {subtitle}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: radii.lg,
    backgroundColor: colors.brand.coralSoft,
    borderWidth: 1,
    borderColor: colors.brand.coralBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xxs,
  },
  sparkle: {
    position: 'absolute',
    top: 8,
    right: 8,
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  kicker: {
    letterSpacing: 1.8,
    fontWeight: '700',
  },
  title: {
    textAlign: 'center',
  },
  subtitle: {
    textAlign: 'center',
    maxWidth: 320,
  },
});
