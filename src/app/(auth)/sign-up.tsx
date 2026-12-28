import { Link } from 'expo-router';
import { UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { AuthHeader, getAuthErrorMessage, signUpSchema, signUpWithEmail } from '@/features/auth';
import { colors, layout, spacing } from '@/theme';

type FieldErrors = Partial<
  Record<'displayName' | 'email' | 'password' | 'confirmPassword', string>
>;

export default function SignUpScreen() {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignUp = async () => {
    setFormError(null);

    const parsed = signUpSchema.safeParse({
      displayName,
      email,
      password,
      confirmPassword,
    });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (
          field === 'displayName' ||
          field === 'email' ||
          field === 'password' ||
          field === 'confirmPassword'
        ) {
          nextErrors[field] = nextErrors[field] ?? issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setLoading(true);
    try {
      await signUpWithEmail(parsed.data.displayName, parsed.data.email, parsed.data.password);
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
        title="Join Movie Night"
        subtitle="Create your account to save matches and preferences."
      />

      <Card variant="default" style={styles.card}>
        {formError ? <ErrorBanner message={formError} /> : null}

        <Input
          label="Display name"
          placeholder="Your name"
          value={displayName}
          onChangeText={setDisplayName}
          error={fieldErrors.displayName}
          autoCapitalize="words"
          autoComplete="name"
          editable={!loading}
          testID="sign-up-name-input"
        />

        <Input
          label="Email"
          placeholder="you@example.com"
          value={email}
          onChangeText={setEmail}
          error={fieldErrors.email}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          textContentType="emailAddress"
          editable={!loading}
          testID="sign-up-email-input"
        />

        <Input
          label="Password"
          placeholder="At least 6 characters"
          value={password}
          onChangeText={setPassword}
          error={fieldErrors.password}
          isPassword
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          editable={!loading}
          testID="sign-up-password-input"
        />

        <Input
          label="Confirm password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          error={fieldErrors.confirmPassword}
          isPassword
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          editable={!loading}
          onSubmitEditing={() => void handleSignUp()}
          testID="sign-up-confirm-input"
        />

        <Button
          label="Create Account"
          onPress={() => void handleSignUp()}
          loading={loading}
          icon={<UserPlus size={18} color={colors.text.onBrand} />}
          testID="sign-up-submit-button"
        />
      </Card>

      <View style={styles.footerRow}>
        <Text variant="bodySmall" tone="secondary">
          Already have an account?{' '}
        </Text>
        <Link href="/(auth)/sign-in" asChild>
          <Pressable hitSlop={8} disabled={loading}>
            <Text variant="bodySmall" tone="coral" style={styles.footerLink}>
              Sign in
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
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  footerLink: {
    fontWeight: '700',
  },
});
