import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';

import { FeaturedHero } from '@/features/discovery/components/FeaturedHero';
import type { MovieSummary } from '@/features/discovery/types';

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

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

const heroMovie: MovieSummary = {
  id: 900001,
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
};

describe('FeaturedHero', () => {
  it('renders featured movie info, sample data badge, and invokes details callback', async () => {
    const onViewDetails = jest.fn();
    const { getByText, getByTestId } = await render(
      <FeaturedHero
        movie={heroMovie}
        source="fixture"
        isWideScreen={false}
        onViewDetails={onViewDetails}
      />,
    );

    expect(getByText('FEATURED TONIGHT')).toBeTruthy();
    expect(getByText('SAMPLE DATA')).toBeTruthy();
    expect(getByText('Orbital Horizon')).toBeTruthy();
    expect(getByText('8.6')).toBeTruthy();

    await fireEvent.press(getByTestId('featured-hero-details-button'));
    expect(onViewDetails).toHaveBeenCalledWith(heroMovie);
  });
});
