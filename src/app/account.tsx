import { router, type Href } from 'expo-router';
import {
  Bookmark,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserRound,
} from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { getAuthErrorMessage, signOutUser, useAuthStore } from '@/features/auth';
import { colors, layout, radii, spacing } from '@/theme';

export default function AccountScreen() {
  const user = useAuthStore((state) => state.user);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmGuestSignOut, setConfirmGuestSignOut] = useState(false);

  const performSignOut = async () => {
    setError(null);
    setConfirmGuestSignOut(false);
    setSigningOut(true);
    try {
      await signOutUser();
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setSigningOut(false);
    }
  };

  const handleSignOutPress = () => {
    if (!user?.isAnonymous) {
      void performSignOut();
      return;
    }

    if (Platform.OS === 'web') {
      setConfirmGuestSignOut(true);
      return;
    }

    Alert.alert(
      'Sign out of guest session?',
      'Your guest account is not linked to an email yet. Signing out will disconnect this session permanently.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: () => void performSignOut(),
        },
      ],
    );
  };

  const isGuest = Boolean(user?.isAnonymous);
  const displayLabel = user?.displayName ?? (isGuest ? 'Movie Guest' : 'Movie Lover');
  const usingEmulator = process.env.EXPO_PUBLIC_USE_FIREBASE_EMULATORS === 'true';

  return (
    <Screen scroll maxWidth={layout.maxContentWidth} edges={['bottom', 'left', 'right']}>
      {error ? <ErrorBanner message={error} /> : null}

      <Card variant="elevated" style={styles.profileCard}>
        <View style={styles.identityRow}>
          <View style={styles.avatar}>
            <UserRound size={24} color={isGuest ? colors.brand.amber : colors.brand.coral} />
          </View>
          <View style={styles.identityCopy}>
            <Text variant="heading">{displayLabel}</Text>
            <Text variant="bodySmall" tone="secondary">
              {user?.email ?? 'Anonymous guest session'}
            </Text>
          </View>
        </View>

        <View style={styles.badgeRow}>
          <View style={[styles.statusBadge, isGuest ? styles.guestBadge : styles.verifiedBadge]}>
            {isGuest ? (
              <ShieldAlert size={14} color={colors.brand.amber} />
            ) : (
              <ShieldCheck size={14} color={colors.status.success} />
            )}
            <Text variant="caption" tone={isGuest ? 'amber' : 'success'} style={styles.badgeText}>
              {isGuest ? 'GUEST ACCOUNT' : 'EMAIL ACCOUNT'}
            </Text>
          </View>

          {usingEmulator ? (
            <View style={[styles.statusBadge, styles.emulatorBadge]}>
              <Sparkles size={14} color={colors.status.info} />
              <Text variant="caption" tone="primary" style={styles.badgeText}>
                LOCAL EMULATORS
              </Text>
            </View>
          ) : null}
        </View>

        <View style={styles.divider} />

        <View style={styles.metaList}>
          <View style={styles.metaItem}>
            <Text variant="caption" tone="muted">
              User ID (UID)
            </Text>
            <Text variant="mono" tone="amber" selectable testID="account-user-uid">
              {user?.uid ?? '—'}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <Text variant="caption" tone="muted">
              Auth Providers
            </Text>
            <Text variant="bodySmall" tone="secondary">
              {user?.providerIds.length ? user.providerIds.join(', ') : 'anonymous'}
            </Text>
          </View>
        </View>
      </Card>

      {isGuest ? (
        <Card variant="highlighted" style={styles.upgradeCard}>
          <Text variant="heading">Save your progress</Text>
          <Text variant="bodySmall" tone="secondary">
            Link this guest account to an email and password to keep the exact same User ID and
            preserve your future matches and preferences.
          </Text>
          <Button
            label="Link Email Account"
            onPress={() => router.push('/upgrade-account')}
            icon={<ShieldCheck size={18} color={colors.text.onBrand} />}
            testID="account-upgrade-button"
          />
        </Card>
      ) : null}

      {confirmGuestSignOut ? (
        <Card variant="default" style={styles.confirmCard}>
          <ErrorBanner
            tone="warning"
            message="This guest account is unlinked. Signing out will disconnect this session permanently."
          />
          <View style={styles.confirmActions}>
            <Button
              label="Cancel"
              variant="secondary"
              fullWidth={false}
              onPress={() => setConfirmGuestSignOut(false)}
              style={styles.confirmButton}
            />
            <Button
              label="Confirm Sign Out"
              variant="danger"
              fullWidth={false}
              loading={signingOut}
              onPress={() => void performSignOut()}
              style={styles.confirmButton}
              testID="account-confirm-sign-out-button"
            />
          </View>
        </Card>
      ) : null}

      <View style={styles.actions}>
        <Button
          label="Open Profile & Preferences"
          variant="secondary"
          onPress={() => router.push('/profile' as Href)}
          icon={<Bookmark size={18} color={colors.brand.amber} />}
          testID="account-profile-button"
        />

        <Button
          label="Sign Out"
          variant={isGuest ? 'danger' : 'secondary'}
          loading={signingOut}
          onPress={handleSignOutPress}
          icon={<LogOut size={18} color={isGuest ? colors.text.onBrand : colors.text.primary} />}
          testID="account-sign-out-button"
        />
      </View>

      <Text variant="caption" tone="muted" style={styles.footerNote}>
        Movie data is provided via Cloud Functions proxy. Firestore profile and room rules arrive in
        Phase 3.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    gap: spacing.md,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radii.pill,
    backgroundColor: colors.background.higher,
    borderWidth: 1,
    borderColor: colors.border.default,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identityCopy: {
    flex: 1,
    gap: 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  guestBadge: {
    backgroundColor: colors.brand.amberSoft,
    borderColor: colors.brand.amberBorder,
  },
  verifiedBadge: {
    backgroundColor: colors.status.successSoft,
    borderColor: colors.status.successBorder,
  },
  emulatorBadge: {
    backgroundColor: colors.status.infoSoft,
    borderColor: colors.status.infoBorder,
  },
  badgeText: {
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border.subtle,
  },
  metaList: {
    gap: spacing.sm,
  },
  metaItem: {
    gap: 2,
  },
  upgradeCard: {
    gap: spacing.sm,
  },
  confirmCard: {
    gap: spacing.sm,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    justifyContent: 'flex-end',
  },
  confirmButton: {
    flex: 1,
  },
  actions: {
    marginTop: spacing.xs,
    gap: spacing.sm,
  },
  footerNote: {
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
