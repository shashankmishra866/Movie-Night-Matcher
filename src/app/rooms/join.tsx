import { router, useLocalSearchParams } from 'expo-router';
import { Ticket } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/features/auth';
import {
  getRoomErrorMessage,
  joinRoomByCode,
  joinRoomFormSchema,
  normalizeRoomCode,
  useRoomsStore,
} from '@/features/rooms';
import { colors, layout, spacing } from '@/theme';

export default function JoinRoomScreen() {
  const params = useLocalSearchParams<{ code?: string | string[] }>();
  const rawParamCode = Array.isArray(params.code) ? params.code[0] : params.code;
  const user = useAuthStore((state) => state.user);
  const clearPendingInviteCode = useRoomsStore((state) => state.clearPendingInviteCode);

  const [code, setCode] = useState(rawParamCode ? normalizeRoomCode(rawParamCode) : '');
  const [prevParamCode, setPrevParamCode] = useState(rawParamCode);
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [codeError, setCodeError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (rawParamCode !== prevParamCode) {
    setPrevParamCode(rawParamCode);
    if (rawParamCode) {
      setCode(normalizeRoomCode(rawParamCode));
    }
  }

  useEffect(() => {
    if (rawParamCode) {
      clearPendingInviteCode();
    }
  }, [clearPendingInviteCode, rawParamCode]);

  const handleJoin = async () => {
    setFormError(null);
    setCodeError(undefined);

    const parsed = joinRoomFormSchema.safeParse({
      code,
      displayName: displayName.trim().length > 0 ? displayName.trim() : undefined,
    });

    if (!parsed.success) {
      clearPendingInviteCode();
      setCodeError(parsed.error.issues[0]?.message ?? 'Enter a valid 6-character code.');
      return;
    }

    setLoading(true);
    try {
      const joined = await joinRoomByCode(parsed.data.code, parsed.data.displayName);
      clearPendingInviteCode();
      router.replace({ pathname: '/rooms/[roomId]', params: { roomId: joined.roomId } });
    } catch (error) {
      clearPendingInviteCode();
      setFormError(getRoomErrorMessage(error));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen
      scroll
      keyboardAvoiding
      centered
      maxWidth={layout.maxFormWidth}
      edges={['bottom', 'left', 'right']}
    >
      <Card variant="default" style={styles.card}>
        <Text variant="title">Join a Movie Room</Text>
        <Text variant="bodySmall" tone="secondary">
          Enter the 6-character invite code shared by your host (up to 12 participants per room).
        </Text>

        {formError ? <ErrorBanner message={formError} /> : null}

        <Input
          label="Invite code"
          placeholder="K7M4PX"
          value={code}
          onChangeText={(value) => setCode(normalizeRoomCode(value).slice(0, 6))}
          error={codeError}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={6}
          editable={!loading}
          style={styles.codeInput}
          testID="join-room-code-input"
        />

        <Input
          label="Display name (optional)"
          placeholder="How friends see you"
          value={displayName}
          onChangeText={setDisplayName}
          maxLength={40}
          editable={!loading}
          onSubmitEditing={() => void handleJoin()}
          testID="join-room-name-input"
        />

        <Button
          label="Join Room"
          loading={loading}
          onPress={() => void handleJoin()}
          icon={<Ticket size={18} color={colors.text.onBrand} />}
          testID="join-room-submit-button"
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
  },
  codeInput: {
    letterSpacing: 4,
    fontWeight: '700',
    fontSize: 18,
  },
});
