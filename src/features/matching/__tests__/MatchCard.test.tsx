import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';

import { MatchCard } from '@/features/matching/components/MatchCard';

jest.mock('lucide-react-native', () => ({
  Bookmark: () => null,
  BookmarkCheck: () => null,
  Clapperboard: () => null,
  Star: () => null,
  ThumbsDown: () => null,
  ThumbsUp: () => null,
  Trophy: () => null,
}));

jest.mock('expo-image', () => ({
  Image: () => null,
}));

describe('MatchCard', () => {
  it('renders confirmed aggregate match progress without exposing voter names', async () => {
    const onPress = jest.fn();
    const { getByText, getByTestId } = await render(
      <MatchCard
        movieId={900001}
        title="Orbital Horizon"
        posterUrl={null}
        releaseYear={2025}
        voteAverage={8.6}
        likeCount={3}
        passCount={0}
        requiredVotes={3}
        activeCount={3}
        badgeLabel="UNANIMOUS MATCH"
        isConfirmedMatch
        onPress={onPress}
      />,
    );

    expect(getByText('UNANIMOUS MATCH')).toBeTruthy();
    expect(getByText('Orbital Horizon')).toBeTruthy();
    expect(getByText('3/3 liked')).toBeTruthy();

    await fireEvent.press(getByTestId('match-card-900001'));
    expect(onPress).toHaveBeenCalledWith(900001);
  });

  it('renders ranked fallback badge and votes needed', async () => {
    const { getByText } = await render(
      <MatchCard
        movieId={900002}
        title="Midnight Ramen Club"
        posterUrl={null}
        releaseYear={2024}
        voteAverage={8.1}
        likeCount={2}
        passCount={1}
        requiredVotes={3}
        activeCount={3}
        badgeLabel="SCORE 68"
        isConfirmedMatch={false}
        rank={1}
        onPress={jest.fn()}
      />,
    );

    expect(getByText('#1')).toBeTruthy();
    expect(getByText('SCORE 68')).toBeTruthy();
    expect(getByText('2/3 needed')).toBeTruthy();
  });

  it('invokes onToggleWatchlist without triggering card navigation', async () => {
    const onPress = jest.fn();
    const onToggleWatchlist = jest.fn();
    const { getByTestId } = await render(
      <MatchCard
        movieId={900001}
        title="Orbital Horizon"
        posterUrl={null}
        releaseYear={2025}
        voteAverage={8.6}
        likeCount={2}
        passCount={0}
        requiredVotes={2}
        activeCount={2}
        badgeLabel="UNANIMOUS MATCH"
        isConfirmedMatch
        inWatchlist={false}
        onToggleWatchlist={onToggleWatchlist}
        onPress={onPress}
      />,
    );

    await fireEvent.press(getByTestId('match-watchlist-900001'), { stopPropagation: jest.fn() });
    expect(onToggleWatchlist).toHaveBeenCalledWith(900001);
    expect(onPress).not.toHaveBeenCalled();
  });
});
