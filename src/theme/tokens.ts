import type { ViewStyle } from 'react-native';

/**
 * Movie Night Matcher — Cinema-Dark Design Tokens
 *
 * Brand palette:
 * - Warm Coral (#E5484D): primary interactive accent
 * - Marquee Amber (#F5A524): ratings, badges, and highlights
 */
export const colors = {
  background: {
    canvas: '#0B0D12',
    surface: '#13161F',
    elevated: '#1C202D',
    higher: '#242938',
    overlay: 'rgba(11, 13, 18, 0.78)',
  },
  border: {
    subtle: 'rgba(255, 255, 255, 0.08)',
    default: 'rgba(255, 255, 255, 0.14)',
    strong: 'rgba(255, 255, 255, 0.24)',
    focus: '#E5484D',
  },
  brand: {
    coral: '#E5484D',
    coralPressed: '#C93A3F',
    coralSoft: 'rgba(229, 72, 77, 0.14)',
    coralBorder: 'rgba(229, 72, 77, 0.36)',
    amber: '#F5A524',
    amberPressed: '#D98E14',
    amberSoft: 'rgba(245, 165, 36, 0.14)',
    amberBorder: 'rgba(245, 165, 36, 0.36)',
  },
  text: {
    primary: '#F5F7FA',
    secondary: '#A6ADBB',
    muted: '#6E7687',
    inverse: '#0B0D12',
    onBrand: '#FFFFFF',
  },
  status: {
    success: '#30A46C',
    successSoft: 'rgba(48, 164, 108, 0.14)',
    successBorder: 'rgba(48, 164, 108, 0.36)',
    danger: '#E5484D',
    dangerSoft: 'rgba(229, 72, 77, 0.14)',
    dangerBorder: 'rgba(229, 72, 77, 0.36)',
    warning: '#F5A524',
    warningSoft: 'rgba(245, 165, 36, 0.14)',
    warningBorder: 'rgba(245, 165, 36, 0.36)',
    info: '#3E9BFA',
    infoSoft: 'rgba(62, 155, 250, 0.14)',
    infoBorder: 'rgba(62, 155, 250, 0.36)',
  },
} as const;

export const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radii = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const layout = {
  minTouchTarget: 44,
  buttonHeight: 50,
  inputHeight: 52,
  maxFormWidth: 460,
  maxContentWidth: 640,
  screenPaddingHorizontal: 20,
} as const;

export const zIndex = {
  base: 0,
  elevated: 10,
  overlay: 20,
  modal: 30,
  toast: 40,
} as const;

export const shadows: Record<'card' | 'elevated' | 'glowCoral', ViewStyle> = {
  card: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 12,
    elevation: 4,
  },
  elevated: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 8,
  },
  glowCoral: {
    shadowColor: '#E5484D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.32,
    shadowRadius: 14,
    elevation: 6,
  },
};

export const theme = {
  colors,
  spacing,
  radii,
  layout,
  zIndex,
  shadows,
} as const;

export type AppTheme = typeof theme;
