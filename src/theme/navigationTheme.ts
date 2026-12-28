import { DarkTheme, type Theme } from 'expo-router';

import { colors } from './tokens';

/**
 * React Navigation / Expo Router theme aligned with the cinema-dark palette.
 */
export const cinemaNavigationTheme: Theme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: colors.brand.coral,
    background: colors.background.canvas,
    card: colors.background.surface,
    text: colors.text.primary,
    border: colors.border.subtle,
    notification: colors.brand.amber,
  },
};
