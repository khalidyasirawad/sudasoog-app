export const theme = {
  colors: {
    bg: '#101924',
    surface: '#16212E',
    accent: '#E5A335',
    accentHover: '#EDA838',
    textPrimary: '#FFFFFF',
    textSecondary: 'rgba(245,247,250,0.7)',
    danger: '#E5534B',
    success: '#3DBE7A',
  },
  spacing: [4, 8, 12, 16, 24, 32],
  radius: {
    card: 16,
    input: 12,
    pill: 999,
  },
  minTouch: 48,
  fonts: {
    latin: {
      regular: 'Montserrat-Regular',
      bold: 'Montserrat-Bold',
    },
    arabic: {
      regular: 'Cairo-Regular',
      bold: 'Cairo-Bold',
    },
  },
} as const;

export type Theme = typeof theme;
