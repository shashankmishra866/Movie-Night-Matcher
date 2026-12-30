import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Dices, Flame, Trophy } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { LoadingScreen } from '@/components/feedback/LoadingScreen';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import {
  buildSpinPool,
  computeDisplayRequiredVotes,
  formatMatchRuleLabel,
  MatchCard,
  SpinToDecideModal,
  useRankedFallbackPicks,
  useRoomMatches,
  type SpinCandidate,
} from '@/features/matching';
import {
  getProfileErrorMessage,
  useToggleWatchlistMutation,
  useWatchlistQuery,
} from '@/features/profile';
import { RoomStatusBadge, useRoomSubscription } from '@/features/rooms';
import { colors, layout, spacing } from '@/theme';

export default function RoomMatchesScreen() {
  const params = useLocalSearchParams<{ roomId?: string | string[] }>();
  const roomId = Array.isArray(params.roomId) ? params.roomId[0] : params.roomId;

  const roomSub = useRoomSubscription(roomId ?? null);
  const matchesSub = useRoomMatches(roomId ?? null);
  const fallbackSub = useRankedFallbackPicks(roomId ?? null, 10);
  const watchlistQuery = useWatchlistQuery();
  const toggleWatchlistMutation = useToggleWatchlistMutation();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [spinVisible, setSpinVisible] = useState(false);
  const [watchlistError, setWatchlistError] = useState<string | null>(null);
  const [pendingWatchlistId, setPendingWatchlistId] = useState<number | null>(null);
  const expiresAtMs = roomSub.data?.expiresAtMs;

  const watchlistIds = useMemo(
    () => new Set((watchlistQuery.data ?? []).map((item) => item.movieId)),
    [watchlistQuery.data],
  );

  const fallbackMovies = useMemo(() => {
    const matchedIds = new Set(matchesSub.data.map((m) => m.movieId));
    return fallbackSub.data.filter(
      (movie) => !matchedIds.has(movie.id) && (movie.likeCount > 0 || movie.passCount > 0),
    );
  }, [fallbackSub.data, matchesSub.data]);

  const spinPool = useMemo(() => {
    const matchCandidates: SpinCandidate[] = matchesSub.data.map((m) => ({
      movieId: m.movieId,
      title: m.title,
      posterUrl: m.posterUrl,
      releaseYear: m.releaseYear,
      voteAverage: m.voteAverage,
      isConfirmedMatch: true,
    }));
    const fallbackCandidates: SpinCandidate[] = fallbackMovies.map((m) => ({
      movieId: m.id,
      title: m.title,
      posterUrl: m.posterUrl,
      releaseYear: m.releaseYear,
      voteAverage: m.voteAverage,
      isConfirmedMatch: false,
    }));
    return buildSpinPool(matchCandidates, fallbackCandidates);
  }, [fallbackMovies, matchesSub.data]);

  const openMovieDetails = useCallback((movieId: number) => {
    router.push({ pathname: '/movie/[id]', params: { id: String(movieId) } });
  }, []);

  const handleToggleWatchlist = useCallback(
    async (movieId: number) => {
      if (pendingWatchlistId !== null) return;
      setWatchlistError(null);
      setPendingWatchlistId(movieId);
      try {
        if (watchlistIds.has(movieId)) {
          await toggleWatchlistMutation.mutateAsync({ movieId });
          return;
        }
        const fromMatch = matchesSub.data.find((m) => m.movieId === movieId);
        const fromFallback = fallbackMovies.find((m) => m.id === movieId);
        const title = fromMatch?.title ?? fromFallback?.title;
        if (!title) {
          return;
        }
        await toggleWatchlistMutation.mutateAsync({
          movieId,
          movie: {
            title,
            posterPath: fromFallback?.posterPath ?? null,
            posterUrl: fromMatch?.posterUrl ?? fromFallback?.posterUrl ?? null,
            releaseYear: fromMatch?.releaseYear ?? fromFallback?.releaseYear ?? null,
            voteAverage: fromMatch?.voteAverage ?? fromFallback?.voteAverage ?? 0,
            genreIds: fromFallback?.genreIds ?? [],
          },
        });
      } catch (err) {
        setWatchlistError(getProfileErrorMessage(err));
      } finally {
        setPendingWatchlistId(null);
      }
    },
    [fallbackMovies, matchesSub.data, pendingWatchlistId, toggleWatchlistMutation, watchlistIds],
  );

  useEffect(() => {
    if (!expiresAtMs) return;
    const remaining = expiresAtMs - Date.now();
    if (remaining <= 0) return;
    const timer = setTimeout(() => setNowMs(Date.now()), Math.min(remaining + 50, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [expiresAtMs]);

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
    room.status === 'closed' || room.status === 'expired' || room.expiresAtMs <= nowMs;
  const requiredVotes = computeDisplayRequiredVotes(room.activeParticipantCount, room.matchRule);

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

      {watchlistError ? <ErrorBanner message={watchlistError} /> : null}

      <Button
        label="Spin to Decide"
        variant="secondary"
        onPress={() => setSpinVisible(true)}
        icon={<Dices size={18} color={colors.brand.amber} />}
        testID="open-spin-to-decide-button"
      />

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
                inWatchlist={watchlistIds.has(match.movieId)}
                watchlistBusy={pendingWatchlistId === match.movieId}
                onToggleWatchlist={handleToggleWatchlist}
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
                inWatchlist={watchlistIds.has(movie.id)}
                watchlistBusy={pendingWatchlistId === movie.id}
                onToggleWatchlist={handleToggleWatchlist}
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

      <SpinToDecideModal
        visible={spinVisible}
        pool={spinPool}
        onClose={() => setSpinVisible(false)}
        onOpenMovie={openMovieDetails}
      />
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
