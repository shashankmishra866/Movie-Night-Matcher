import { Link } from 'expo-router';
import { MailCheck } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import {
  AuthHeader,
  forgotPasswordSchema,
  getAuthErrorMessage,
  sendPasswordReset,
} from '@/features/auth';
import { colors, layout, spacing } from '@/theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    setFormError(null);
    setSentTo(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message);
      return;
    }

    setEmailError(undefined);
    setLoading(true);
    try {
      await sendPasswordReset(parsed.data.email);
      setSentTo(parsed.data.email);
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      scroll
      keyboardAvoiding
      maxWidth={layout.maxFormWidth}
      edges={['bottom', 'left', 'right']}
    >
      <AuthHeader
        title="Reset password"
        subtitle="Enter your email and we will send you a password reset link."
      />

      <Card variant="default" style={styles.card}>
        {formError ? <ErrorBanner message={formError} /> : null}
        {sentTo ? (
          <ErrorBanner
            tone="success"
            message={`Password reset email sent to ${sentTo}. Check your inbox (or the Firebase Auth Emulator console logs during local testing).`}
          />
        ) : null}

        <Input
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={setEmail}
          error={emailError}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          editable={!loading}
          onSubmitEditing={() => void handleReset()}
          testID="forgot-password-email-input"
        />

        <Button
          label={sentTo ? 'Send Again' : 'Send Reset Link'}
          onPress={() => void handleReset()}
          loading={loading}
          icon={<MailCheck size={18} color={colors.text.onBrand} />}
          testID="forgot-password-submit-button"
        />
      </Card>

      <View style={styles.footerRow}>
        <Link href="/(auth)/sign-in" asChild>
          <Pressable hitSlop={8} disabled={loading}>
            <Text variant="bodySmall" tone="coral" style={styles.footerLink}>
              Back to Sign In
            </Text>
          </Pressable>
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  footerRow: {
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  footerLink: {
    fontWeight: '700',
  },
});
