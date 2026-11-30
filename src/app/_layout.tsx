import { IBMPlexMono_400Regular, IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono';
import { IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, usePathname, useSegments, type Href } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';

import { usePushRegistration } from '@/lib/push';
import { useReminderSync } from '@/lib/reminders';
import { usePrefs } from '@/store/prefs';
import { useBackendSync, useSession } from '@/store/session';
import { AppThemeProvider, useTheme } from '@/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    // Preload the icon font; otherwise icons can render blank on first paint / slow networks.
    ...Ionicons.font,
    IBMPlexSans_400Regular,
    IBMPlexSans_500Medium,
    IBMPlexSans_600SemiBold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });
  useBackendSync();
  useReminderSync();
  usePushRegistration();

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
        <Stack.Screen name="admin" options={{ animation: 'fade' }} />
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
  const pathname = usePathname();
  const returnTo = useRef<string | null>(null);

  useEffect(() => {
    if (!hydrated || !authReady) return;
    const at = segments[0] as string | undefined;
    // Organiser accounts are not participants: no onboarding, they live in /admin.
    if (user?.role) {
      // admin/(tabs)/index serves "/admin" (typed routes list it as /admin/index).
      if (at !== 'admin' || (segments as string[])[1] === 'login') router.replace('/admin' as Href);
      return;
    }
    if (at === 'admin' && (segments as string[])[1] !== 'login') router.replace('/');
    else if (!user && !introSeen && at !== 'welcome' && at !== 'admin') router.replace('/welcome');
    else if (user && profile === null && at !== 'onboarding') {
      // Come back here after the form (e.g. the competition they tapped Register on).
      if (at !== 'welcome') returnTo.current = pathname;
      router.replace('/onboarding');
    } else if (user && profile && (at === 'welcome' || at === 'onboarding')) {
      const back = returnTo.current;
      returnTo.current = null;
      router.replace((back ?? '/') as Href);
    }
  }, [hydrated, authReady, user, profile, introSeen, segments]); // eslint-disable-line react-hooks/exhaustive-deps -- pathname read only when redirecting
}
