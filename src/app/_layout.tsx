import { Inter_400Regular, Inter_500Medium, Inter_700Bold } from '@expo-google-fonts/inter';
import { SpaceGrotesk_500Medium, SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { usePrefs } from '@/store/prefs';
import { useBackendSync, useSession } from '@/store/session';
import { AppThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_700Bold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_700Bold,
  });
  useBackendSync();

  useEffect(() => {
    if (fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded]);

  if (!fontsLoaded) return null;
  return (
    <AppThemeProvider>
      <Navigation />
    </AppThemeProvider>
  );
}

function Navigation() {
  const { c, dark } = useTheme();
  useAuthGate();
  const base = dark ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{ ...base, colors: { ...base.colors, background: c.bg, card: c.surface, text: c.text, border: c.border, primary: c.accent } }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
        <Stack.Screen name="pass" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="competition/[id]" />
        <Stack.Screen name="help" options={{ presentation: 'modal' }} />
      </Stack>
    </ThemeProvider>
  );
}

/** First launch → welcome. Signed in without a users/{uid} doc → onboarding form. */
function useAuthGate() {
  const segments = useSegments();
  const introSeen = usePrefs((s) => s.introSeen);
  const hydrated = usePrefs.persist.hasHydrated();
  const authReady = useSession((s) => s.authReady);
  const user = useSession((s) => s.user);
  const profile = useSession((s) => s.profile);

  useEffect(() => {
    if (!hydrated || !authReady) return;
    const at = segments[0] as string | undefined;
    if (!user && !introSeen && at !== 'welcome') router.replace('/welcome');
    else if (user && profile === null && at !== 'onboarding') router.replace('/onboarding');
    else if (user && profile && (at === 'welcome' || at === 'onboarding')) router.replace('/');
  }, [hydrated, authReady, user, profile, introSeen, segments]);
}
