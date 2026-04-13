// ─────────────────────────────────────────────────────
// Design Tokens — "Lavender Dream" palette
// Every visual value in the app references this file.
// ─────────────────────────────────────────────────────

export const colors = {
  // Primary palette
  cream: '#FFFBF7',
  lavender: '#E6D9F2',
  softPink: '#F5E6F0',
  warmPurple: '#B8A1D6',
  deepPlum: '#6B5B7D',
  white: '#FFFFFF',
  black: '#000000',

  // Subtle mood backgrounds
  moodHappy: '#F5E6F0',
  moodCalm: '#EDDCEA',
  moodNeutral: '#E5D2E4',
  moodSad: '#DDC8DE',
  moodStressed: '#D5BED8',

  // Semantic
  overlay: 'rgba(107, 91, 125, 0.15)',
  destructive: '#D94F4F',
  destructiveBg: '#FDECEC',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
};

export const typography = {
  family: {
    mono: 'Courier',
  },
  size: {
    xs: 12,
    sm: 14,
    base: 16,
    lg: 18,
    xl: 24,
    xxl: 32,
    xxxl: 48,
  },
  weight: {
    regular: '400',
    medium: '500',
    bold: '700',
  },
  lineHeight: {
    tight: 1.2,
    base: 1.5,
    relaxed: 1.7,
  },
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const shadows = {
  soft: {
    shadowColor: '#6B5B7D',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 2,
  },
  medium: {
    shadowColor: '#6B5B7D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 4,
  },
};

export const layout = {
  screenPadding: spacing.xl,
  sectionSpacing: spacing.xxl,
  elementSpacing: spacing.md,
  minTouchTarget: 44,
};
