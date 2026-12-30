import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';

import { MoreLikeThisRow } from '@/features/discovery/components/MoreLikeThisRow';
import type { MovieSummary } from '@/features/discovery/types';

jest.mock('lucide-react-native', () => ({
  ChevronLeft: () => null,
  ChevronRight: () => null,
  Clapperboard: () => null,
  Star: () => null,
}));

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: () => null,
}));

const sampleRec: MovieSummary = {
  id: 900002,
  title: 'Midnight Ramen Club',
  overview: 'Comedy drama.',
  posterPath: null,
  posterUrl: null,
  backdropUrl: null,
  releaseDate: '2024-06-21',
  releaseYear: 2024,
  voteAverage: 8.1,
  voteCount: 1980,
  genreIds: [35, 18],
  originalLanguage: 'ja',
};

describe('MoreLikeThisRow', () => {
  it('returns null when there are no recommendations', async () => {
    const { queryByTestId } = await render(
      <MoreLikeThisRow
        recommendations={[]}
        cardWidth={150}
        isWideScreen={false}
        onPressMovie={jest.fn()}
      />,
    );
    expect(queryByTestId('more-like-this-row')).toBeNull();
  });

  it('renders recommendations and notifies when pressed', async () => {
    const onPress = jest.fn();
    const { getByText, getByTestId } = await render(
      <MoreLikeThisRow
        recommendations={[sampleRec]}
        cardWidth={150}
        isWideScreen={false}
        onPressMovie={onPress}
      />,
    );

    expect(getByText('More Like This')).toBeTruthy();
    await fireEvent.press(getByTestId('rec-card-900002'));
    expect(onPress).toHaveBeenCalledWith(sampleRec);
  });
});
