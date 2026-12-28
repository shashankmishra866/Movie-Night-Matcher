import type { ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { colors, radii, shadows, spacing } from '@/theme';

export type CardVariant = 'default' | 'elevated' | 'highlighted';

export interface CardProps {
  children: ReactNode;
  variant?: CardVariant;
  style?: ViewStyle;
}

export function Card({ children, variant = 'default', style }: CardProps) {
  return (
    <View
      style={[
        styles.base,
        variant === 'default' && styles.default,
        variant === 'elevated' && styles.elevated,
        variant === 'highlighted' && styles.highlighted,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    borderWidth: 1,
    gap: spacing.sm,
  },
  default: {
    backgroundColor: colors.background.surface,
    borderColor: colors.border.subtle,
    ...shadows.card,
  },
  elevated: {
    backgroundColor: colors.background.elevated,
    borderColor: colors.border.default,
    ...shadows.elevated,
  },
  highlighted: {
    backgroundColor: colors.background.surface,
    borderColor: colors.brand.amberBorder,
    ...shadows.card,
  },
});
