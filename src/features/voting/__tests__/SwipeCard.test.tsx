import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';

import type { RoomMovie } from '@/features/rooms/types';
import { SwipeCard } from '@/features/voting/components/SwipeCard';

jest.mock('lucide-react-native', () => ({
  Clapperboard: () => null,
  Info: () => null,
  Star: () => null,
}));

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: () => null,
}));

const movie: RoomMovie = {
  id: 900001,
  deckOrder: 0,
  title: 'Orbital Horizon',
  overview: 'A salvage crew intercepts a drifting research vessel near Europa.',
  posterPath: null,
  posterUrl: null,
  backdropUrl: null,
  releaseDate: '2025-11-14',
  releaseYear: 2025,
  voteAverage: 8.6,
  voteCount: 4210,
  genreIds: [878, 53],
  originalLanguage: 'en',
  likeCount: 0,
  passCount: 0,
  weightedScore: 17.2,
  seededAtMs: 0,
};

describe('SwipeCard', () => {
  it('renders movie metadata and triggers details callback', async () => {
    const onOpenDetails = jest.fn();
    const { getByText, getByTestId } = await render(
      <SwipeCard movie={movie} onOpenDetails={onOpenDetails} cardHeight={440} />,
    );

    expect(getByText('Orbital Horizon')).toBeTruthy();
    expect(getByText('2025')).toBeTruthy();
    expect(getByText('8.6')).toBeTruthy();
    expect(getByText(movie.overview)).toBeTruthy();

    await fireEvent.press(getByTestId('swipe-card-details-button'));
    expect(onOpenDetails).toHaveBeenCalledWith(movie);
  });
});
