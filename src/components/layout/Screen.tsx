import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { colors, layout, spacing } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  keyboardAvoiding?: boolean;
  centered?: boolean;
  maxWidth?: number;
  edges?: readonly Edge[];
  contentStyle?: ViewStyle;
  style?: ViewStyle;
}

export function Screen({
  children,
  scroll = false,
  keyboardAvoiding = false,
  centered = false,
  maxWidth = layout.maxContentWidth,
  edges = ['top', 'bottom', 'left', 'right'],
  contentStyle,
  style,
}: ScreenProps) {
  const inner = (
    <View
      style={[
        styles.inner,
        centered && styles.centered,
        maxWidth ? { maxWidth, width: '100%', alignSelf: 'center' } : undefined,
        contentStyle,
      ]}
    >
      {children}
    </View>
  );

  const body = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, centered && styles.scrollCentered]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {inner}
    </ScrollView>
  ) : (
    inner
  );

  const wrapped = keyboardAvoiding ? (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {body}
    </KeyboardAvoidingView>
  ) : (
    body
  );

  return (
    <SafeAreaView style={[styles.safeArea, style]} edges={edges}>
      {wrapped}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background.canvas,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPaddingHorizontal,
    paddingVertical: spacing.lg,
  },
  scrollCentered: {
    justifyContent: 'center',
  },
  inner: {
    flex: 1,
    gap: spacing.md,
  },
  centered: {
    justifyContent: 'center',
  },
});
