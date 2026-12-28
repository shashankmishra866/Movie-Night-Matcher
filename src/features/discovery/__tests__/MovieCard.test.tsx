import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';

import { MovieCard } from '@/features/discovery/components/MovieCard';
import type { MovieSummary } from '@/features/discovery/types';

jest.mock('lucide-react-native', () => ({
  Clapperboard: () => null,
  Star: () => null,
}));

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: () => null,
}));

const sampleMovie: MovieSummary = {
  id: 900001,
  title: 'Orbital Horizon',
  overview: 'A sci-fi thriller.',
  posterPath: null,
  posterUrl: null,
  backdropUrl: null,
  releaseDate: '2025-11-14',
  releaseYear: 2025,
  voteAverage: 8.6,
  voteCount: 4210,
  genreIds: [878],
  originalLanguage: 'en',
};

describe('MovieCard', () => {
  it('renders title, year, rating badge, and handles press', async () => {
    const onPress = jest.fn();
    const { getAllByText, getByText, getByTestId } = await render(
      <MovieCard movie={sampleMovie} onPress={onPress} />,
    );

    expect(getAllByText('Orbital Horizon').length).toBeGreaterThanOrEqual(1);
    expect(getByText('2025')).toBeTruthy();
    expect(getByText('8.6')).toBeTruthy();

    await fireEvent.press(getByTestId('movie-card-900001'));
    expect(onPress).toHaveBeenCalledWith(sampleMovie);
  });
});
