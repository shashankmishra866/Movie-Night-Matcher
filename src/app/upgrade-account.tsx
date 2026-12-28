import { router } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import {
  getAuthErrorMessage,
  linkGuestToEmail,
  linkGuestToEmailSchema,
  useAuthStore,
} from '@/features/auth';
import { colors, layout, spacing } from '@/theme';

type FieldErrors = Partial<
  Record<'displayName' | 'email' | 'password' | 'confirmPassword', string>
>;

export default function UpgradeAccountScreen() {
  const user = useAuthStore((state) => state.user);

  const [displayName, setDisplayName] = useState(
    user?.displayName && user.displayName !== 'Movie Guest' ? user.displayName : '',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [successUid, setSuccessUid] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isAlreadyLinked = Boolean(user && !user.isAnonymous);

  const handleLinkAccount = async () => {
    setFormError(null);

    const parsed = linkGuestToEmailSchema.safeParse({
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
      const upgraded = await linkGuestToEmail(
        parsed.data.displayName,
        parsed.data.email,
        parsed.data.password,
      );
      setSuccessUid(upgraded.uid);
    } catch (error) {
      setFormError(getAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  if (successUid || isAlreadyLinked) {
    return (
      <Screen scroll centered maxWidth={layout.maxFormWidth} edges={['bottom', 'left', 'right']}>
        <Card variant="highlighted" style={styles.card}>
          <View style={styles.successHeader}>
            <ShieldCheck size={28} color={colors.status.success} />
            <Text variant="heading">Account linked</Text>
          </View>
          <Text variant="bodySmall" tone="secondary">
            Your guest session is now permanently linked to your email account while keeping the
            exact same User ID and data.
          </Text>
          <View style={styles.uidBox}>
            <Text variant="caption" tone="muted">
              Preserved User ID
            </Text>
            <Text variant="mono" tone="amber" selectable>
              {successUid ?? user?.uid}
            </Text>
          </View>
          <Button label="Done" onPress={() => router.back()} testID="upgrade-done-button" />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      keyboardAvoiding
      maxWidth={layout.maxFormWidth}
      edges={['bottom', 'left', 'right']}
    >
      <View style={styles.header}>
        <Text variant="title">Link your guest account</Text>
        <Text variant="bodySmall" tone="secondary">
          Add an email and password to keep your existing User ID and future matches safe.
        </Text>
      </View>

      <Card variant="default" style={styles.card}>
        {formError ? <ErrorBanner message={formError} /> : null}

        {user ? (
          <View style={styles.uidBox}>
            <Text variant="caption" tone="muted">
              Current Guest User ID (will be preserved)
            </Text>
            <Text variant="mono" tone="amber" selectable>
              {user.uid}
            </Text>
          </View>
        ) : null}

        <Input
          label="Display name"
          placeholder="Your name"
          value={displayName}
          onChangeText={setDisplayName}
          error={fieldErrors.displayName}
          autoCapitalize="words"
          autoComplete="name"
          editable={!loading}
          testID="upgrade-name-input"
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
          testID="upgrade-email-input"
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
          testID="upgrade-password-input"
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
          onSubmitEditing={() => void handleLinkAccount()}
          testID="upgrade-confirm-input"
        />

        <Button
          label="Link Email Account"
          onPress={() => void handleLinkAccount()}
          loading={loading}
          icon={<ShieldCheck size={18} color={colors.text.onBrand} />}
          testID="upgrade-submit-button"
        />

        <Button label="Not Now" variant="ghost" onPress={() => router.back()} disabled={loading} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  card: {
    gap: spacing.md,
  },
  successHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  uidBox: {
    backgroundColor: colors.background.elevated,
    borderRadius: 10,
    padding: spacing.sm,
    gap: 2,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
});
