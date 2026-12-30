import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CloudOff, RefreshCw, Trophy } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorBanner } from '@/components/feedback/ErrorBanner';
import { LoadingScreen } from '@/components/feedback/LoadingScreen';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import {
  getRoomErrorMessage,
  loadMoreRoomMovies,
  RoomStatusBadge,
  useMyVotes,
  useRoomMovies,
  useRoomSubscription,
  type RoomMovie,
  type VoteDecision,
} from '@/features/rooms';
import { MatchModal, SwipeDeck, useVoteSync } from '@/features/voting';
import { colors, layout, radii, spacing } from '@/theme';

export default function RoomVoteScreen() {
  const params = useLocalSearchParams<{ roomId?: string | string[] }>();
  const roomId = Array.isArray(params.roomId) ? params.roomId[0] : params.roomId;

  const roomSub = useRoomSubscription(roomId ?? null);
  const moviesSub = useRoomMovies(roomId ?? null);
  const myVotesSub = useMyVotes(roomId ?? null);
  const voteSync = useVoteSync(roomId ?? null);

  const [optimisticVotedIds, setOptimisticVotedIds] = useState<Set<number>>(new Set());
  const [loadingMore, setLoadingMore] = useState(false);
  const [deckError, setDeckError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const expiresAtMs = roomSub.data?.expiresAtMs;

  useEffect(() => {
    if (!expiresAtMs) return;
    const remaining = expiresAtMs - Date.now();
    if (remaining <= 0) return;
    const timer = setTimeout(() => setNowMs(Date.now()), Math.min(remaining + 50, 2_147_483_647));
    return () => clearTimeout(timer);
  }, [expiresAtMs]);

  const votedMovieIds = useMemo(() => {
    const ids = new Set<number>(optimisticVotedIds);
    for (const vote of myVotesSub.data) {
      ids.add(vote.movieId);
    }
    for (const pending of voteSync.roomPendingVotes) {
      ids.add(pending.movieId);
    }
    return ids;
  }, [myVotesSub.data, optimisticVotedIds, voteSync.roomPendingVotes]);

  const unvotedMovies = useMemo(
    () => moviesSub.data.filter((movie) => !votedMovieIds.has(movie.id)),
    [moviesSub.data, votedMovieIds],
  );

  if (!roomId || roomSub.status === 'loading' || moviesSub.status === 'loading') {
    return <LoadingScreen message="Preparing your movie deck..." />;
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
  const currentMovie = unvotedMovies[0] ?? null;
  const nextMovie = unvotedMovies[1] ?? null;
  const votedCount = moviesSub.data.length - unvotedMovies.length;

  const handleVote = (movie: RoomMovie, decision: VoteDecision) => {
    if (isReadOnly || room.status !== 'voting') return;
    setDeckError(null);
    setOptimisticVotedIds((prev) => {
      const next = new Set(prev);
      next.add(movie.id);
      return next;
    });

    void voteSync.submitVote({ roomId: room.id, movieId: movie.id, decision }).then((outcome) => {
      if (outcome.status === 'dropped' && outcome.error) {
        setDeckError(outcome.error);
      }
    });
  };

  const handleOpenDetails = (movie: RoomMovie) => {
    router.push({ pathname: '/movie/[id]', params: { id: String(movie.id) } });
  };

  const handleLoadMore = async () => {
    setDeckError(null);
    setLoadingMore(true);
    try {
      await loadMoreRoomMovies(room.id);
    } catch (error) {
      setDeckError(getRoomErrorMessage(error));
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <Screen scroll maxWidth={layout.maxContentWidth} edges={['bottom', 'left', 'right']}>
      <Stack.Screen options={{ title: room.name }} />

      <View style={styles.topRow}>
        <RoomStatusBadge
          status={isReadOnly && room.status !== 'closed' ? 'expired' : room.status}
        />
        <Text variant="caption" tone="secondary">
          {votedCount} / {moviesSub.data.length} voted
        </Text>
      </View>

      {!voteSync.isOnline || voteSync.pendingCount > 0 ? (
        <View style={styles.syncBar}>
          <View style={styles.syncLeft}>
            <CloudOff size={15} color={colors.brand.amber} />
            <Text variant="caption" tone="amber" style={styles.syncText}>
              {!voteSync.isOnline
                ? `Offline · ${voteSync.pendingCount} vote${voteSync.pendingCount === 1 ? '' : 's'} queued`
                : `${voteSync.pendingCount} pending vote${voteSync.pendingCount === 1 ? '' : 's'} syncing`}
            </Text>
          </View>
          {voteSync.isOnline && voteSync.pendingCount > 0 ? (
            <Button
              label="Sync Now"
              variant="ghost"
              fullWidth={false}
              icon={<RefreshCw size={14} color={colors.text.primary} />}
              onPress={() => void voteSync.flushNow()}
              style={styles.syncBtn}
            />
          ) : null}
        </View>
      ) : null}

      {deckError ? <ErrorBanner message={deckError} /> : null}
      {voteSync.lastError && !deckError ? (
        <ErrorBanner tone="warning" message={voteSync.lastError} />
      ) : null}
      {voteSync.droppedNotices.length > 0 ? (
        <ErrorBanner
          tone="warning"
          message={`${voteSync.droppedNotices.length} queued vote(s) could not be saved: ${voteSync.droppedNotices[0]?.reason}`}
        />
      ) : null}

      {isReadOnly ? (
        <Card variant="default" style={styles.stateCard}>
          <Text variant="heading">Voting is closed</Text>
          <Text variant="bodySmall" tone="secondary" style={styles.stateCopy}>
            This room is read-only. View confirmed matches and ranked fallback picks.
          </Text>
          <Button
            label="View Matches & Picks"
            icon={<Trophy size={18} color={colors.text.onBrand} />}
            onPress={() =>
              router.replace({ pathname: '/rooms/[roomId]/matches', params: { roomId: room.id } })
            }
          />
        </Card>
      ) : room.status !== 'voting' ? (
        <Card variant="default" style={styles.stateCard}>
          <Text variant="heading">Waiting in lobby</Text>
          <Text variant="bodySmall" tone="secondary" style={styles.stateCopy}>
            The host hasn&apos;t started voting yet.
          </Text>
          <Button label="Back to Lobby" variant="secondary" onPress={() => router.back()} />
        </Card>
      ) : currentMovie ? (
        <SwipeDeck
          currentMovie={currentMovie}
          nextMovie={nextMovie}
          onVote={handleVote}
          onOpenDetails={handleOpenDetails}
        />
      ) : (
        <Card variant="highlighted" style={styles.stateCard}>
          <Text variant="heading">You&apos;ve voted on every movie!</Text>
          <Text variant="bodySmall" tone="secondary" style={styles.stateCopy}>
            {room.deckMeta.hasMore
              ? 'Load another batch from TMDB or check your group matches.'
              : 'Check your confirmed matches and top ranked picks.'}
          </Text>
          {room.deckMeta.hasMore ? (
            <Button
              label="Load More Movies"
              loading={loadingMore}
              onPress={() => void handleLoadMore()}
              testID="vote-load-more-button"
            />
          ) : null}
          <Button
            label={`View Matches (${room.matchCount})`}
            variant={room.deckMeta.hasMore ? 'secondary' : 'primary'}
            icon={<Trophy size={18} color={colors.brand.amber} />}
            onPress={() =>
              router.push({ pathname: '/rooms/[roomId]/matches', params: { roomId: room.id } })
            }
          />
        </Card>
      )}

      <MatchModal
        match={voteSync.celebratedMatch}
        onKeepSwiping={voteSync.dismissCelebratedMatch}
        onViewMatches={() => {
          voteSync.dismissCelebratedMatch();
          router.push({ pathname: '/rooms/[roomId]/matches', params: { roomId: room.id } });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  syncBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
    backgroundColor: colors.brand.amberSoft,
    borderWidth: 1,
    borderColor: colors.brand.amberBorder,
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  syncText: {
    fontWeight: '600',
  },
  syncBtn: {
    minHeight: 34,
    paddingHorizontal: spacing.sm,
  },
  stateCard: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xxl,
  },
  stateCopy: {
    textAlign: 'center',
    maxWidth: 320,
  },
});
