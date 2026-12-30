import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Flame, LogOut, Play, ShieldAlert, Trophy, XCircle } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { LoadingScreen } from '@/components/feedback/LoadingScreen';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { useAuthStore } from '@/features/auth';
import { computeDisplayRequiredVotes, formatMatchRuleLabel } from '@/features/matching';
import {
  ALLOWED_THRESHOLD_PRESETS,
  closeRoom,
  getRoomErrorMessage,
  leaveRoom,
  ParticipantList,
  RoomCodeCard,
  RoomStatusBadge,
  startRoomVoting,
  updateRoomSettings,
  useRoomParticipants,
  useRoomSubscription,
  type RoomMatchRule,
} from '@/features/rooms';
import { colors, layout, radii, spacing } from '@/theme';

function formatTimeRemaining(expiresAtMs: number): string {
  const diff = expiresAtMs - Date.now();
  if (diff <= 0) return 'Expired';
  const totalMinutes = Math.floor(diff / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${mins}m remaining` : `${mins}m remaining`;
}

export default function RoomLobbyScreen() {
  const params = useLocalSearchParams<{ roomId?: string | string[] }>();
  const roomId = Array.isArray(params.roomId) ? params.roomId[0] : params.roomId;
  const user = useAuthStore((state) => state.user);

  const roomSub = useRoomSubscription(roomId ?? null);
  const participantsSub = useRoomParticipants(roomId ?? null);

  const [busyAction, setBusyAction] = useState<'start' | 'close' | 'leave' | 'settings' | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const expiresAtMs = roomSub.data?.expiresAtMs;

  useEffect(() => {
    if (!expiresAtMs) return;
    const remaining = expiresAtMs - Date.now();
    if (remaining <= 0) return;
    const timer = setTimeout(() => setNowMs(Date.now()), Math.min(remaining + 50, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [expiresAtMs]);

  if (!roomId || roomSub.status === 'loading') {
    return <LoadingScreen message="Loading room lobby..." />;
  }

  if (roomSub.status === 'error') {
    return (
      <Screen centered maxWidth={layout.maxFormWidth} edges={['bottom', 'left', 'right']}>
        <ErrorBanner message={roomSub.error ?? 'Unable to load this room.'} />
        <Button
          label="Back to Rooms"
          variant="secondary"
          onPress={() => router.replace('/rooms')}
        />
      </Screen>
    );
  }

  const room = roomSub.data;
  if (!room) {
    return (
      <Screen centered maxWidth={layout.maxFormWidth} edges={['bottom', 'left', 'right']}>
        <ErrorBanner message="Room not found or you no longer have access." />
        <Button
          label="Back to Rooms"
          variant="secondary"
          onPress={() => router.replace('/rooms')}
        />
      </Screen>
    );
  }

  const isHost = user?.uid === room.hostUid;
  const isReadOnly =
    room.status === 'closed' || room.status === 'expired' || room.expiresAtMs <= nowMs;
  const requiredVotes = computeDisplayRequiredVotes(room.activeParticipantCount, room.matchRule);

  const runAction = async (
    kind: 'start' | 'close' | 'leave' | 'settings',
    fn: () => Promise<void>,
  ) => {
    setActionError(null);
    setBusyAction(kind);
    try {
      await fn();
    } catch (error) {
      setActionError(getRoomErrorMessage(error));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRuleChange = (nextRule: RoomMatchRule) => {
    void runAction('settings', async () => {
      await updateRoomSettings(room.id, nextRule);
    });
  };

  const handleLeave = () => {
    const confirmLeave = () => {
      void runAction('leave', async () => {
        await leaveRoom(room.id);
        router.replace('/rooms');
      });
    };

    if (Platform.OS === 'web') {
      confirmLeave();
      return;
    }

    Alert.alert(
      'Leave room?',
      'Your votes will be removed from active matching until you rejoin.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Leave', style: 'destructive', onPress: confirmLeave },
      ],
    );
  };

  const handleClose = () => {
    const confirmClose = () => {
      void runAction('close', async () => {
        await closeRoom(room.id);
      });
    };

    if (Platform.OS === 'web') {
      confirmClose();
      return;
    }

    Alert.alert(
      'Close room?',
      'Voting will stop and everyone can still view final matches read-only.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Close Room', style: 'destructive', onPress: confirmClose },
      ],
    );
  };

  return (
    <Screen scroll maxWidth={layout.maxContentWidth} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: room.name }} />

      <View style={styles.headerMeta}>
        <RoomStatusBadge
          status={isReadOnly && room.status !== 'closed' ? 'expired' : room.status}
        />
        <Text variant="caption" tone="muted">
          {isReadOnly ? 'Read-only summary' : formatTimeRemaining(room.expiresAtMs)}
        </Text>
      </View>

      {actionError ? <ErrorBanner message={actionError} /> : null}
      {isReadOnly ? (
        <ErrorBanner
          tone="warning"
          message={
            room.status === 'closed'
              ? 'This room is closed. Existing participants can review matches and ranked picks in read-only mode.'
              : 'This room has expired. Existing participants can review matches and ranked picks in read-only mode.'
          }
        />
      ) : null}

      {room.activeParticipantCount < 2 && !isReadOnly ? (
        <ErrorBanner
          tone="info"
          message="Invite at least 1 friend to unlock confirmed group matches (solo voting still tracks your picks)."
        />
      ) : null}

      <RoomCodeCard code={room.code} readOnly={isReadOnly} />

      <View style={styles.primaryActions}>
        {room.status === 'voting' && !isReadOnly ? (
          <Button
            label="Swipe Movies"
            icon={<Flame size={18} color={colors.text.onBrand} />}
            onPress={() =>
              router.push({ pathname: '/rooms/[roomId]/vote', params: { roomId: room.id } })
            }
            testID="lobby-swipe-button"
          />
        ) : room.status === 'lobby' && isHost && !isReadOnly ? (
          <Button
            label="Start Voting"
            loading={busyAction === 'start'}
            icon={<Play size={18} color={colors.text.onBrand} fill={colors.text.onBrand} />}
            onPress={() =>
              void runAction('start', async () => {
                await startRoomVoting(room.id);
                router.push({ pathname: '/rooms/[roomId]/vote', params: { roomId: room.id } });
              })
            }
            testID="lobby-start-voting-button"
          />
        ) : null}

        <Button
          label={`View Matches & Picks (${room.matchCount})`}
          variant="secondary"
          icon={<Trophy size={18} color={colors.brand.amber} />}
          onPress={() =>
            router.push({ pathname: '/rooms/[roomId]/matches', params: { roomId: room.id } })
          }
          testID="lobby-matches-button"
        />
      </View>

      <Card variant="default" style={styles.ruleCard}>
        <View style={styles.ruleHeader}>
          <Text variant="heading">Matching Rule</Text>
          <Text variant="caption" tone="amber" style={styles.ruleValue}>
            {formatMatchRuleLabel(room.matchRule)}
          </Text>
        </View>
        <Text variant="bodySmall" tone="secondary">
          {room.activeParticipantCount >= 2
            ? `Needs ${requiredVotes} of ${room.activeParticipantCount} active likes to match. Individual ballots stay secret.`
            : 'Requires at least 2 active participants for confirmed group matches.'}
        </Text>

        {isHost && !isReadOnly ? (
          <View style={styles.ruleControls}>
            <Pressable
              disabled={busyAction === 'settings'}
              onPress={() => handleRuleChange({ mode: 'unanimous', thresholdRatio: null })}
              style={[
                styles.ruleChip,
                room.matchRule.mode === 'unanimous' && styles.ruleChipActive,
              ]}
            >
              <Text
                variant="caption"
                tone={room.matchRule.mode === 'unanimous' ? 'amber' : 'secondary'}
                style={styles.ruleChipText}
              >
                Unanimous
              </Text>
            </Pressable>
            {ALLOWED_THRESHOLD_PRESETS.map((preset) => {
              const active =
                room.matchRule.mode === 'threshold' && room.matchRule.thresholdRatio === preset;
              return (
                <Pressable
                  key={preset}
                  disabled={busyAction === 'settings'}
                  onPress={() => handleRuleChange({ mode: 'threshold', thresholdRatio: preset })}
                  style={[styles.ruleChip, active && styles.ruleChipActive]}
                >
                  <Text
                    variant="caption"
                    tone={active ? 'amber' : 'secondary'}
                    style={styles.ruleChipText}
                  >
                    {Math.round(preset * 100)}%
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Card>

      <ParticipantList
        participants={participantsSub.data}
        activeCount={room.activeParticipantCount}
        maxParticipants={room.maxParticipants}
        currentUid={user?.uid ?? null}
        movieCount={room.deckMeta.movieCount}
      />

      {!isReadOnly ? (
        <View style={styles.dangerActions}>
          {isHost ? (
            <Button
              label="Close Room"
              variant="secondary"
              loading={busyAction === 'close'}
              icon={<XCircle size={18} color={colors.text.secondary} />}
              onPress={handleClose}
              testID="lobby-close-room-button"
            />
          ) : null}
          <Button
            label="Leave Room"
            variant="danger"
            loading={busyAction === 'leave'}
            icon={<LogOut size={18} color={colors.text.onBrand} />}
            onPress={handleLeave}
            testID="lobby-leave-room-button"
          />
        </View>
      ) : (
        <Card variant="default" style={styles.privacyNote}>
          <ShieldAlert size={16} color={colors.text.muted} />
          <Text variant="caption" tone="muted" style={styles.privacyText}>
            Room finalized. Only aggregate results and matches are visible.
          </Text>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  primaryActions: {
    gap: spacing.sm,
  },
  ruleCard: {
    gap: spacing.xs,
  },
  ruleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ruleValue: {
    fontWeight: '700',
  },
  ruleControls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  ruleChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  ruleChipActive: {
    backgroundColor: colors.brand.amberSoft,
    borderColor: colors.brand.amberBorder,
  },
  ruleChipText: {
    fontWeight: '700',
  },
  dangerActions: {
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  privacyNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  privacyText: {
    flex: 1,
  },
});
