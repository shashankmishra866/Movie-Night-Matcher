import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';

import { WatchProvidersSection } from '@/features/discovery/components/WatchProvidersSection';

jest.mock('lucide-react-native', () => ({
  ExternalLink: () => null,
  Tv: () => null,
}));

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(async () => ({ type: 'opened' })),
}));

describe('WatchProvidersSection', () => {
  it('renders Stream, Rent, Buy buckets, JustWatch attribution, and opens link', async () => {
    const { getByText, getByTestId } = await render(
      <WatchProvidersSection
        providers={{
          region: 'IN',
          link: 'https://www.themoviedb.org/movie/900001/watch?locale=IN',
          flatrate: [{ providerId: 119, providerName: 'Amazon Prime Video', logoUrl: null }],
          rent: [{ providerId: 2, providerName: 'Apple TV', logoUrl: null }],
          buy: [{ providerId: 3, providerName: 'Google Play Movies', logoUrl: null }],
        }}
      />,
    );

    expect(getByText('Where to Watch (IN)')).toBeTruthy();
    expect(getByText('Stream')).toBeTruthy();
    expect(getByText('Amazon Prime Video')).toBeTruthy();
    expect(getByText('Rent')).toBeTruthy();
    expect(getByText('Apple TV')).toBeTruthy();
    expect(getByText('Buy')).toBeTruthy();
    expect(getByText('Google Play Movies')).toBeTruthy();
    expect(getByText('Streaming availability provided by JustWatch via TMDB.')).toBeTruthy();

    await fireEvent.press(getByTestId('watch-providers-link'));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
      'https://www.themoviedb.org/movie/900001/watch?locale=IN',
    );
  });

  it('renders clear empty state when region has no providers', async () => {
    const { getByTestId, getByText, queryByTestId } = await render(
      <WatchProvidersSection
        providers={{
          region: 'JP',
          link: null,
          flatrate: [],
          rent: [],
          buy: [],
        }}
      />,
    );

    expect(getByTestId('watch-providers-empty')).toBeTruthy();
    expect(getByText('No streaming, rental, or purchase options listed for JP.')).toBeTruthy();
    expect(queryByTestId('watch-providers-link')).toBeNull();
    expect(getByText('Streaming availability provided by JustWatch via TMDB.')).toBeTruthy();
  });
});
