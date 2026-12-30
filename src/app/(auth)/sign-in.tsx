import { Link } from 'expo-router';
import { LogIn, UserRound } from 'lucide-react-native';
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
  continueAsGuest,
  getAuthErrorMessage,
  signInSchema,
  signInWithEmail,
  useAuthStore,
} from '@/features/auth';
import { useRoomsStore } from '@/features/rooms';
import { colors, layout, spacing } from '@/theme';

type FieldErrors = Partial<Record<'email' | 'password', string>>;

export default function SignInScreen() {
  const storeError = useAuthStore((state) => state.error);
  const setStoreError = useAuthStore((state) => state.setError);
  const pendingInviteCode = useRoomsStore((state) => state.pendingInviteCode);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [activeAction, setActiveAction] = useState<'email' | 'guest' | null>(null);

  const isBusy = activeAction !== null;
  const visibleError = formError ?? storeError;

  const handleSignIn = async () => {
    setFormError(null);
    setStoreError(null);

    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'email' || field === 'password') {
          nextErrors[field] = nextErrors[field] ?? issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setActiveAction('email');
    try {
      await signInWithEmail(parsed.data.email, parsed.data.password);
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setActiveAction(null);
    }
  };

  const handleGuestSignIn = async () => {
    setFormError(null);
    setStoreError(null);
    setFieldErrors({});
    setActiveAction('guest');
    try {
      await continueAsGuest('Movie Guest');
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setActiveAction(null);
    }
  };

  return (
    <Screen scroll keyboardAvoiding centered maxWidth={layout.maxFormWidth}>
      <AuthHeader title="Welcome back" subtitle="Sign in to pick tonight's movie with friends." />

      <Card variant="default" style={styles.card}>
        {pendingInviteCode ? (
          <ErrorBanner
            tone="warning"
            message={`Sign in or continue as a guest to join room ${pendingInviteCode}.`}
          />
        ) : null}
        {visibleError ? <ErrorBanner message={visibleError} /> : null}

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
          editable={!isBusy}
          testID="sign-in-email-input"
        />

        <Input
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChangeText={setPassword}
          error={fieldErrors.password}
          isPassword
          autoCapitalize="none"
          autoComplete="password"
          textContentType="password"
          editable={!isBusy}
          onSubmitEditing={() => void handleSignIn()}
          testID="sign-in-password-input"
        />

        <View style={styles.forgotRow}>
          <Link href="/(auth)/forgot-password" asChild>
            <Pressable hitSlop={8} disabled={isBusy}>
              <Text variant="caption" tone="amber">
                Forgot password?
              </Text>
            </Pressable>
          </Link>
        </View>

        <Button
          label="Sign In"
          onPress={() => void handleSignIn()}
          loading={activeAction === 'email'}
          disabled={isBusy}
          icon={<LogIn size={18} color={colors.text.onBrand} />}
          testID="sign-in-submit-button"
        />

        <View style={styles.dividerRow}>
          <View style={styles.dividerLine} />
          <Text variant="caption" tone="muted">
            OR
          </Text>
          <View style={styles.dividerLine} />
        </View>

        <Button
          label="Continue as Guest"
          variant="secondary"
          onPress={() => void handleGuestSignIn()}
          loading={activeAction === 'guest'}
          disabled={isBusy}
          icon={<UserRound size={18} color={colors.brand.amber} />}
          testID="sign-in-guest-button"
        />

        <Text variant="caption" tone="muted" style={styles.guestNote}>
          You can link your guest session to an email account later without losing your data.
        </Text>
      </Card>

      <View style={styles.footerRow}>
        <Text variant="bodySmall" tone="secondary">
          New here?{' '}
        </Text>
        <Link href="/(auth)/sign-up" asChild>
          <Pressable hitSlop={8} disabled={isBusy}>
            <Text variant="bodySmall" tone="coral" style={styles.footerLink}>
              Create an account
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
  forgotRow: {
    alignItems: 'flex-end',
    marginTop: -spacing.xxs,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginVertical: spacing.xxs,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border.subtle,
  },
  guestNote: {
    textAlign: 'center',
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
