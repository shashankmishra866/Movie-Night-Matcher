import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Flame, Trophy } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { LoadingScreen } from '@/components/feedback/LoadingScreen';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import {
  computeDisplayRequiredVotes,
  formatMatchRuleLabel,
  MatchCard,
  useRankedFallbackPicks,
  useRoomMatches,
} from '@/features/matching';
import { RoomStatusBadge, useRoomSubscription } from '@/features/rooms';
import { colors, layout, spacing } from '@/theme';

export default function RoomMatchesScreen() {
  const params = useLocalSearchParams<{ roomId?: string | string[] }>();
  const roomId = Array.isArray(params.roomId) ? params.roomId[0] : params.roomId;

  const roomSub = useRoomSubscription(roomId ?? null);
  const matchesSub = useRoomMatches(roomId ?? null);
  const fallbackSub = useRankedFallbackPicks(roomId ?? null, 10);

  if (!roomId || roomSub.status === 'loading' || matchesSub.status === 'loading') {
    return <LoadingScreen message="Loading matches..." />;
  }

  const room = roomSub.data;
  if (!room) {
    return (
      <Screen centered maxWidth={layout.maxFormWidth} edges={['bottom', 'left', 'right']}>
        <ErrorBanner message="Room not found or access revoked." />
        <Button
          label="Back to Rooms"
          variant="secondary"
          onPress={() => router.replace('/rooms')}
        />
      </Screen>
    );
  }

  const isReadOnly =
    room.status === 'closed' || room.status === 'expired' || room.expiresAtMs <= Date.now();
  const requiredVotes = computeDisplayRequiredVotes(room.activeParticipantCount, room.matchRule);
  const matchedIds = new Set(matchesSub.data.map((m) => m.movieId));
  const fallbackMovies = fallbackSub.data.filter(
    (movie) => !matchedIds.has(movie.id) && (movie.likeCount > 0 || movie.passCount > 0),
  );

  const openMovieDetails = (movieId: number) => {
    router.push({ pathname: '/movie/[id]', params: { id: String(movieId) } });
  };

  return (
    <Screen scroll maxWidth={layout.maxContentWidth} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: `${room.name} — Results` }} />

      <View style={styles.topRow}>
        <RoomStatusBadge
          status={isReadOnly && room.status !== 'closed' ? 'expired' : room.status}
        />
        <Text variant="caption" tone="amber">
          {formatMatchRuleLabel(room.matchRule)}
          {room.activeParticipantCount >= 2
            ? ` · ${requiredVotes}/${room.activeParticipantCount} to match`
            : ''}
        </Text>
      </View>

      {isReadOnly ? (
        <ErrorBanner
          tone="warning"
          message="This room is read-only. These are the final aggregate group results (individual ballots stay secret)."
        />
      ) : null}

      {matchesSub.status === 'error' && matchesSub.error ? (
        <ErrorBanner message={matchesSub.error} />
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Trophy size={18} color={colors.brand.amber} />
          <Text variant="heading">Confirmed Matches ({matchesSub.data.length})</Text>
        </View>

        {matchesSub.data.length === 0 ? (
          <Card variant="default" style={styles.emptyCard}>
            <Text variant="bodySmall" tone="secondary" style={styles.emptyCopy}>
              {room.activeParticipantCount < 2
                ? 'Waiting for at least 2 active participants before confirmed matches can trigger.'
                : 'No confirmed matches yet. Check the ranked fallback picks below!'}
            </Text>
          </Card>
        ) : (
          <View style={styles.list}>
            {matchesSub.data.map((match) => (
              <MatchCard
                key={match.movieId}
                movieId={match.movieId}
                title={match.title}
                posterUrl={match.posterUrl}
                releaseYear={match.releaseYear}
                voteAverage={match.voteAverage}
                likeCount={match.likeCount}
                passCount={match.passCount}
                requiredVotes={match.requiredVotes}
                activeCount={match.activeParticipantsAtMatch}
                badgeLabel={match.matchType === 'unanimous' ? 'UNANIMOUS MATCH' : 'THRESHOLD MATCH'}
                isConfirmedMatch
                onPress={openMovieDetails}
              />
            ))}
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text variant="heading">Ranked Fallback Picks</Text>
        <Text variant="caption" tone="muted">
          Highest aggregate approval across active participants (secret ballots — no voter names).
        </Text>

        {fallbackSub.status === 'error' && fallbackSub.error ? (
          <ErrorBanner message={fallbackSub.error} />
        ) : fallbackMovies.length === 0 ? (
          <Card variant="default" style={styles.emptyCard}>
            <Text variant="bodySmall" tone="muted" style={styles.emptyCopy}>
              Once participants start swiping, top-scoring contenders will appear here.
            </Text>
          </Card>
        ) : (
          <View style={styles.list}>
            {fallbackMovies.map((movie, index) => (
              <MatchCard
                key={movie.id}
                movieId={movie.id}
                title={movie.title}
                posterUrl={movie.posterUrl}
                releaseYear={movie.releaseYear}
                voteAverage={movie.voteAverage}
                likeCount={movie.likeCount}
                passCount={movie.passCount}
                requiredVotes={Math.max(1, requiredVotes)}
                activeCount={room.activeParticipantCount}
                badgeLabel={`SCORE ${movie.weightedScore.toFixed(0)}`}
                isConfirmedMatch={false}
                rank={index + 1}
                onPress={openMovieDetails}
              />
            ))}
          </View>
        )}
      </View>

      {!isReadOnly && room.status === 'voting' ? (
        <Button
          label="Back to Swiping"
          icon={<Flame size={18} color={colors.text.onBrand} />}
          onPress={() =>
            router.push({ pathname: '/rooms/[roomId]/vote', params: { roomId: room.id } })
          }
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  section: {
    gap: spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  list: {
    gap: spacing.sm,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  emptyCopy: {
    textAlign: 'center',
  },
});
