import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { colors, layout, radii, shadows, spacing } from '@/theme';

import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  icon?: ReactNode;
  fullWidth?: boolean;
  haptic?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  fullWidth = true,
  haptic = true,
  onPress,
  style,
  testID,
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;

  const handlePress: PressableProps['onPress'] = (event) => {
    if (isDisabled) return;
    if (haptic && Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    onPress?.(event);
  };

  const textTone =
    variant === 'primary' || variant === 'danger'
      ? 'onBrand'
      : variant === 'ghost'
        ? 'secondary'
        : 'primary';

  const spinnerColor =
    variant === 'primary' || variant === 'danger' ? colors.text.onBrand : colors.text.primary;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={handlePress}
      testID={testID}
      style={({ pressed }) => [
        styles.base,
        fullWidth && styles.fullWidth,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'ghost' && styles.ghost,
        variant === 'danger' && styles.danger,
        pressed && !isDisabled && styles[`${variant}Pressed`],
        isDisabled && styles.disabled,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={spinnerColor}
          testID={testID ? `${testID}-spinner` : 'button-spinner'}
        />
      ) : (
        <View style={styles.content}>
          {icon}
          <Text variant="label" tone={textTone} style={styles.label}>
            {label}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: layout.buttonHeight,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  fullWidth: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
  },
  primary: {
    backgroundColor: colors.brand.coral,
    borderColor: colors.brand.coral,
    ...shadows.glowCoral,
  },
  primaryPressed: {
    backgroundColor: colors.brand.coralPressed,
    borderColor: colors.brand.coralPressed,
    transform: [{ scale: 0.99 }],
  },
  secondary: {
    backgroundColor: colors.background.elevated,
    borderColor: colors.border.default,
  },
  secondaryPressed: {
    backgroundColor: colors.background.higher,
    borderColor: colors.border.strong,
  },
  ghost: {
    backgroundColor: 'transparent',
    borderColor: 'transparent',
  },
  ghostPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  danger: {
    backgroundColor: colors.status.dangerSoft,
    borderColor: colors.status.dangerBorder,
  },
  dangerPressed: {
    backgroundColor: colors.brand.coralPressed,
    borderColor: colors.brand.coralPressed,
  },
  disabled: {
    opacity: 0.5,
  },
});
