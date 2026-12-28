import { AlertCircle, CheckCircle2, Info } from 'lucide-react-native';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, radii, spacing } from '@/theme';

export type BannerTone = 'error' | 'success' | 'info' | 'warning';

export interface ErrorBannerProps {
  message: string;
  tone?: BannerTone;
  style?: ViewStyle;
}

const bannerConfig: Record<
  BannerTone,
  {
    background: string;
    border: string;
    iconColor: string;
    textTone: 'danger' | 'success' | 'amber' | 'primary';
  }
> = {
  error: {
    background: colors.status.dangerSoft,
    border: colors.status.dangerBorder,
    iconColor: colors.status.danger,
    textTone: 'danger',
  },
  success: {
    background: colors.status.successSoft,
    border: colors.status.successBorder,
    iconColor: colors.status.success,
    textTone: 'success',
  },
  warning: {
    background: colors.status.warningSoft,
    border: colors.status.warningBorder,
    iconColor: colors.status.warning,
    textTone: 'amber',
  },
  info: {
    background: colors.status.infoSoft,
    border: colors.status.infoBorder,
    iconColor: colors.status.info,
    textTone: 'primary',
  },
};

export function ErrorBanner({ message, tone = 'error', style }: ErrorBannerProps) {
  const cfg = bannerConfig[tone];
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertCircle;

  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.container,
        { backgroundColor: cfg.background, borderColor: cfg.border },
        style,
      ]}
    >
      <Icon size={18} color={cfg.iconColor} style={styles.icon} />
      <Text variant="bodySmall" tone={cfg.textTone} style={styles.text}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
  },
  icon: {
    marginTop: 1,
  },
  text: {
    flex: 1,
  },
});
