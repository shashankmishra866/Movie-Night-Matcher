import { router } from 'expo-router';
import { Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Text } from '@/components/ui/Text';
import {
  ALLOWED_THRESHOLD_PRESETS,
  ALLOWED_TTL_HOURS,
  createRoom,
  createRoomFormSchema,
  DEFAULT_ROOM_TTL_HOURS,
  getRoomErrorMessage,
  MAX_ROOM_PARTICIPANTS,
  type RoomDeckCategory,
  type RoomMatchMode,
  type RoomTtlHours,
  type ThresholdPreset,
} from '@/features/rooms';
import { colors, layout, radii, spacing } from '@/theme';

const DECK_CATEGORIES: { value: RoomDeckCategory; label: string }[] = [
  { value: 'trending', label: 'Trending' },
  { value: 'popular', label: 'Popular' },
  { value: 'top_rated', label: 'Top Rated' },
  { value: 'now_playing', label: 'Now Playing' },
  { value: 'upcoming', label: 'Upcoming' },
];

const PARTICIPANT_PRESETS = [2, 4, 6, 8, 12] as const;

export default function CreateRoomScreen() {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<RoomDeckCategory>('trending');
  const [matchMode, setMatchMode] = useState<RoomMatchMode>('unanimous');
  const [thresholdRatio, setThresholdRatio] = useState<ThresholdPreset>(0.67);
  const [ttlHours, setTtlHours] = useState<RoomTtlHours>(DEFAULT_ROOM_TTL_HOURS);
  const [maxParticipants, setMaxParticipants] = useState<number>(MAX_ROOM_PARTICIPANTS);
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    setFormError(null);
    setNameError(undefined);

    const parsed = createRoomFormSchema.safeParse({
      name,
      matchRule: {
        mode: matchMode,
        thresholdRatio: matchMode === 'threshold' ? thresholdRatio : null,
      },
      deckFilters: {
        category,
        genreIds: [],
        minRating: null,
        year: null,
      },
      ttlHours,
      maxParticipants,
    });

    if (!parsed.success) {
      const nameIssue = parsed.error.issues.find((i) => i.path[0] === 'name');
      if (nameIssue) {
        setNameError(nameIssue.message);
      } else {
        setFormError(parsed.error.issues[0]?.message ?? 'Invalid room settings.');
      }
      return;
    }

    setLoading(true);
    try {
      const created = await createRoom(parsed.data);
      router.replace({ pathname: '/rooms/[roomId]', params: { roomId: created.roomId } });
    } catch (error) {
      setFormError(getRoomErrorMessage(error));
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
      <Card variant="default" style={styles.card}>
        {formError ? <ErrorBanner message={formError} /> : null}

        <Input
          label="Room name"
          placeholder="Friday Movie Night"
          value={name}
          onChangeText={setName}
          error={nameError}
          maxLength={50}
          editable={!loading}
          testID="create-room-name-input"
        />

        <View style={styles.section}>
          <Text variant="label" tone="secondary">
            Movie Deck Source
          </Text>
          <View style={styles.pillRow}>
            {DECK_CATEGORIES.map((opt) => {
              const active = category === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setCategory(opt.value)}
                  style={[styles.pill, active && styles.pillCoral]}
                >
                  <Text
                    variant="caption"
                    tone={active ? 'onBrand' : 'secondary'}
                    style={styles.pillText}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text variant="label" tone="secondary">
            Matching Mode
          </Text>
          <View style={styles.pillRow}>
            <Pressable
              onPress={() => setMatchMode('unanimous')}
              style={[styles.pill, matchMode === 'unanimous' && styles.pillAmber]}
              testID="match-mode-unanimous"
            >
              <Text
                variant="caption"
                tone={matchMode === 'unanimous' ? 'amber' : 'secondary'}
                style={styles.pillText}
              >
                Unanimous (Default)
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setMatchMode('threshold')}
              style={[styles.pill, matchMode === 'threshold' && styles.pillAmber]}
              testID="match-mode-threshold"
            >
              <Text
                variant="caption"
                tone={matchMode === 'threshold' ? 'amber' : 'secondary'}
                style={styles.pillText}
              >
                Majority / Threshold
              </Text>
            </Pressable>
          </View>

          {matchMode === 'threshold' ? (
            <View style={styles.subSection}>
              <Text variant="caption" tone="muted">
                Required active likes (rounded up to whole votes):
              </Text>
              <View style={styles.pillRow}>
                {ALLOWED_THRESHOLD_PRESETS.map((preset) => {
                  const active = thresholdRatio === preset;
                  const pct = Math.round(preset * 100);
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => setThresholdRatio(preset)}
                      style={[styles.pill, active && styles.pillCoral]}
                      testID={`threshold-preset-${pct}`}
                    >
                      <Text
                        variant="caption"
                        tone={active ? 'onBrand' : 'secondary'}
                        style={styles.pillText}
                      >
                        {pct}%
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text variant="label" tone="secondary">
            Room Expiration
          </Text>
          <View style={styles.pillRow}>
            {ALLOWED_TTL_HOURS.map((hrs) => {
              const active = ttlHours === hrs;
              return (
                <Pressable
                  key={hrs}
                  onPress={() => setTtlHours(hrs)}
                  style={[styles.pill, active && styles.pillCoral]}
                  testID={`ttl-option-${hrs}`}
                >
                  <Text
                    variant="caption"
                    tone={active ? 'onBrand' : 'secondary'}
                    style={styles.pillText}
                  >
                    {hrs}h{hrs === 24 ? ' (Default)' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <Text variant="label" tone="secondary">
            Max Participants (limit 12)
          </Text>
          <View style={styles.pillRow}>
            {PARTICIPANT_PRESETS.map((count) => {
              const active = maxParticipants === count;
              return (
                <Pressable
                  key={count}
                  onPress={() => setMaxParticipants(count)}
                  style={[styles.pill, active && styles.pillCoral]}
                >
                  <Text
                    variant="caption"
                    tone={active ? 'onBrand' : 'secondary'}
                    style={styles.pillText}
                  >
                    {count}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Button
          label="Create Room"
          loading={loading}
          onPress={() => void handleCreate()}
          icon={<Sparkles size={18} color={colors.text.onBrand} />}
          testID="create-room-submit-button"
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.lg,
  },
  section: {
    gap: spacing.xs,
  },
  subSection: {
    gap: spacing.xs,
    marginTop: spacing.xxs,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  pill: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.background.elevated,
    borderWidth: 1,
    borderColor: colors.border.subtle,
  },
  pillCoral: {
    backgroundColor: colors.brand.coral,
    borderColor: colors.brand.coral,
  },
  pillAmber: {
    backgroundColor: colors.brand.amberSoft,
    borderColor: colors.brand.amberBorder,
  },
  pillText: {
    fontWeight: '600',
  },
});
