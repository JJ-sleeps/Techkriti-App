// "Programme" tokens (docs/DESIGN.md). Greys + ONE signal colour.
// Colour means state (live / changed / error / valid), never decoration.

export const palette = {
  dark: {
    bg: '#0B0B0C',
    surface: '#131314',
    surfaceHi: '#1B1B1D',
    border: '#262628',
    // High-contrast text: hierarchy comes from size/weight, not washed-out greys.
    text: '#F5F5F5',
    textDim: '#D0D0D2',
    textMute: '#9C9CA0',
    /** Emphasis = the text colour itself (inverted buttons, selected chips). */
    accent: '#F5F5F5',
    /** Liquid-glass fallback tint (Android/web) and its light edge. */
    glassFill: 'rgba(38,38,42,0.55)',
    glassEdge: 'rgba(255,255,255,0.16)',
    /** Frosted content panels over the ambient backdrop. */
    glassPanel: 'rgba(255,255,255,0.055)',
    /** Kept for API compatibility: maps to dim grey. */
    accent2: '#D0D0D2',
    /** The one signal colour: live, now, changed, unread. */
    signal: '#FF5B1F',
    success: '#4CC38A',
    warning: '#FF5B1F',
    danger: '#F2555A',
    admin: '#F2555A',
    /** Text on an inverted (accent) surface. */
    onAccent: '#0B0B0C',
  },
  light: {
    bg: '#F6F5F2',
    surface: '#FFFFFF',
    surfaceHi: '#EEEDE9',
    border: '#DEDCD6',
    text: '#0F0F10',
    textDim: '#2E2E31',
    textMute: '#636367',
    accent: '#0F0F10',
    glassFill: 'rgba(255,255,255,0.62)',
    glassEdge: 'rgba(255,255,255,0.9)',
    glassPanel: 'rgba(255,255,255,0.55)',
    accent2: '#2E2E31',
    signal: '#E8490F',
    success: '#1F8A57',
    warning: '#E8490F',
    danger: '#D63A3F',
    admin: '#D63A3F',
    onAccent: '#F6F5F2',
  },
} as const;

export type Palette = { [K in keyof (typeof palette)['dark']]: string };

/** @deprecated decorative gradients are gone; kept so old imports compile (flat). */
export const gradient = ['#EDEDED', '#EDEDED'] as const;

export const radius = { sm: 8, md: 10, lg: 12, pill: 999 } as const;
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const font = {
  display: 'IBMPlexSans_600SemiBold',
  displayMed: 'IBMPlexSans_500Medium',
  body: 'IBMPlexSans_400Regular',
  bodyMed: 'IBMPlexSans_500Medium',
  bodyBold: 'IBMPlexSans_600SemiBold',
  mono: 'IBMPlexMono_400Regular',
  monoBold: 'IBMPlexMono_500Medium',
} as const;

/** @deprecated categories are no longer colour-coded. */
export const categoryColor: Record<string, string> = {};
