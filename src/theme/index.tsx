import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { usePrefs } from '@/store/prefs';
import { palette, type Palette } from './tokens';

export * from './tokens';

type Theme = { c: Palette; dark: boolean };
const ThemeCtx = createContext<Theme>({ c: palette.dark, dark: true });

export function AppThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const pref = usePrefs((s) => s.theme);
  // Dark-first: "system" only switches to light if the OS asks for it.
  const dark = pref === 'dark' || (pref === 'system' && system !== 'light');
  const value = useMemo(() => ({ c: dark ? palette.dark : palette.light, dark }), [dark]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export const useTheme = () => useContext(ThemeCtx);
