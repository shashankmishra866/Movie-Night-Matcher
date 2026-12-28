import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { colors, typography, type TypographyVariant } from '@/theme';

export type TextTone =
  'primary' | 'secondary' | 'muted' | 'coral' | 'amber' | 'success' | 'danger' | 'onBrand';

const toneMap: Record<TextTone, string> = {
  primary: colors.text.primary,
  secondary: colors.text.secondary,
  muted: colors.text.muted,
  coral: colors.brand.coral,
  amber: colors.brand.amber,
  success: colors.status.success,
  danger: colors.status.danger,
  onBrand: colors.text.onBrand,
};

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  tone?: TextTone;
}

export function Text({ variant = 'body', tone = 'primary', style, ...rest }: TextProps) {
  return <RNText style={[typography[variant], { color: toneMap[tone] }, style]} {...rest} />;
}
