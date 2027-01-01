/** Text colours meet WCAG AA contrast (4.5:1) on white and on `bg`; `e2e/a11y.spec.ts` checks the screens. */
export const colors = {
  primary: '#1E66D0',
  primaryDark: '#174F96',
  /** Quieter text on `primary` (the tabs that are not open): 4.6:1. */
  onPrimary: '#E6EEFB',
  accent: '#016E73',
  bg: '#F4F5F7',
  card: '#FFFFFF',
  text: '#1F2328',
  muted: '#5F6672',
  border: '#E3E5E8',
  success: '#1B7430',
  warning: '#7A5600',
  danger: '#B02A37',
  info: '#0E6A7A',
  draft: '#5F6672',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = 10;
