import { router } from 'expo-router';
import { ChevronRight, Plus, Ticket, Users } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { LoadingScreen } from '@/components/feedback/LoadingScreen';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { formatMatchRuleLabel } from '@/features/matching';
import { RoomStatusBadge, useMyRooms, type Room } from '@/features/rooms';
import { colors, layout, radii, spacing } from '@/theme';

function formatExpiry(expiresAtMs: number): string {
  const diffMs = expiresAtMs - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hrs = Math.ceil(diffMs / (60 * 60 * 1000));
  if (hrs <= 1) return '< 1h left';
  return `${hrs}h left`;
}

export default function RoomsHubScreen() {
  const { data: rooms, status, error } = useMyRooms();

  const handleOpenRoom = (room: Room) => {
    router.push({ pathname: '/rooms/[roomId]', params: { roomId: room.id } });
  };

  return (
    <Screen scroll maxWidth={layout.maxContentWidth} edges={['bottom', 'left', 'right']}>
      <View style={styles.heroActions}>
        <Button
          label="Create Room"
          onPress={() => router.push('/rooms/create')}
          icon={<Plus size={18} color={colors.text.onBrand} />}
          style={styles.flexBtn}
          testID="rooms-create-button"
        />
        <Button
          label="Join by Code"
          variant="secondary"
          onPress={() => router.push('/rooms/join')}
          icon={<Ticket size={18} color={colors.brand.amber} />}
          style={styles.flexBtn}
          testID="rooms-join-button"
        />
      </View>

      {status === 'error' && error ? <ErrorBanner message={error} /> : null}

      {status === 'loading' ? (
        <LoadingScreen message="Loading your movie rooms..." />
      ) : rooms.length === 0 ? (
        <Card variant="default" style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Users size={28} color={colors.brand.amber} />
          </View>
          <Text variant="heading">No rooms yet</Text>
          <Text variant="bodySmall" tone="secondary" style={styles.emptyCopy}>
            Create a room to invite friends with a 6-character code and swipe together in real time.
          </Text>
        </Card>
      ) : (
        <View style={styles.list}>
          <Text variant="label" tone="secondary">
            Your Rooms ({rooms.length})
          </Text>
          {rooms.map((room) => (
            <Pressable
              key={room.id}
              onPress={() => handleOpenRoom(room)}
              style={({ pressed }) => pressed && styles.pressed}
              testID={`room-list-item-${room.code}`}
            >
              <Card variant="elevated" style={styles.roomCard}>
                <View style={styles.roomTopRow}>
                  <RoomStatusBadge status={room.status} />
                  <Text variant="mono" tone="amber">
                    {room.code}
                  </Text>
                </View>

                <View style={styles.roomBody}>
                  <View style={styles.roomMeta}>
                    <Text variant="heading" numberOfLines={1}>
                      {room.name}
                    </Text>
                    <Text variant="caption" tone="secondary">
                      {room.activeParticipantCount} / {room.maxParticipants} members ·{' '}
                      {formatMatchRuleLabel(room.matchRule)} · {room.matchCount} match
                      {room.matchCount === 1 ? '' : 'es'}
                    </Text>
                    <Text variant="caption" tone="muted">
                      {room.status === 'closed'
                        ? 'Closed — read-only'
                        : room.status === 'expired'
                          ? 'Expired — read-only'
                          : formatExpiry(room.expiresAtMs)}
                    </Text>
                  </View>
                  <ChevronRight size={20} color={colors.text.muted} />
                </View>
              </Card>
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  heroActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.sm,
  },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: radii.pill,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCopy: {
    textAlign: 'center',
    maxWidth: 320,
  },
  list: {
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.88,
  },
  roomCard: {
    gap: spacing.sm,
  },
  roomTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  roomBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  roomMeta: {
    flex: 1,
    gap: 2,
  },
});
