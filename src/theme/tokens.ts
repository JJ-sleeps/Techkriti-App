// Design tokens. Swap these (or drive them from Remote Config) once the
// official Techkriti'27 brand is released. Screens never hard-code colours.

export const palette = {
  dark: {
    bg: '#0A0A0F',
    surface: '#13131B',
    surfaceHi: '#1C1C27',
    border: '#2A2A38',
    text: '#F4F4F8',
    textDim: '#A3A3B5',
    textMute: '#6E6E82',
    accent: '#7C5CFF',
    accent2: '#00D4FF',
    success: '#22C55E',
    warning: '#F5B300',
    danger: '#FF4D5E',
    admin: '#FF3B5C',
  },
  light: {
    bg: '#F6F6FA',
    surface: '#FFFFFF',
    surfaceHi: '#EEEEF5',
    border: '#DCDCE6',
    text: '#0E0E16',
    textDim: '#4A4A5C',
    textMute: '#7A7A8C',
    accent: '#5B3BF0',
    accent2: '#0096C7',
    success: '#16A34A',
    warning: '#B98500',
    danger: '#E11D48',
    admin: '#E11D48',
  },
} as const;

export type Palette = { [K in keyof (typeof palette)['dark']]: string };

export const gradient = ['#7C5CFF', '#00D4FF'] as const;

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const font = {
  display: 'SpaceGrotesk_700Bold',
  displayMed: 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  bodyMed: 'Inter_500Medium',
  bodyBold: 'Inter_700Bold',
} as const;

// Per-category accent colours (from the website's data.ts `accent`, to be synced).
export const categoryColor: Record<string, string> = {
  Robogames: '#FF6B35',
  Coding: '#00D4FF',
  'AI/ML': '#A855F7',
  Takeoff: '#38BDF8',
  Business: '#F5B300',
  Design: '#EC4899',
  Gaming: '#22C55E',
  Misc: '#94A3B8',
};
