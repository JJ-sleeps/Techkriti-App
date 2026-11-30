import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, Row, T, type IconName } from '@/components/ui';
import { friendlyError } from '@/lib/registrations';
import { backend } from '@/services/backend';
import { usePrefs } from '@/store/prefs';
import { gradient, radius, space, useTheme } from '@/theme';

const SLIDES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'flash', title: 'Your fest, live', body: 'Delays, venue changes and results the moment they happen.' },
  { icon: 'star', title: 'Your own timeline', body: 'Star events, get “leave now” reminders, and see clashes before they happen.' },
  { icon: 'qr-code', title: 'Pass in your pocket', body: 'Register, build teams and show your Festival Pass, even offline.' },
];

export default function Welcome() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { setIntroSeen, setGuest } = usePrefs();
  const slide = SLIDES[i];

  async function google() {
    setError(null);
    setBusy(true);
    try {
      await backend.signInWithGoogle();
      setIntroSeen();
      setGuest(false);
      // The auth gate in _layout routes to onboarding (new user) or home.
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xl, paddingHorizontal: space.xl }}>
      <T v="label" color={c.accent2}>
        Techkriti’27 · IIT Kanpur
      </T>
      <View style={styles.center}>
        <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.orb}>
          <Icon name={slide.icon} size={56} color="#fff" />
        </LinearGradient>
        <T v="hero" center>
          {slide.title}
        </T>
        <T v="body" dim center style={{ maxWidth: 320 }}>
          {slide.body}
        </T>
        <Row gap={6} style={{ marginTop: space.md }}>
          {SLIDES.map((_, k) => (
            <View
              key={k}
              onTouchEnd={() => setI(k)}
              style={{ height: 6, width: k === i ? 22 : 6, borderRadius: 3, backgroundColor: k === i ? c.accent : c.border }}
            />
          ))}
        </Row>
      </View>

      <View style={{ gap: space.md, width: '100%', maxWidth: 420, alignSelf: 'center' }}>
        {i < SLIDES.length - 1 ? (
          <Button label="Next" onPress={() => setI(i + 1)} />
        ) : (
          <Button label="Continue with Google" icon="logo-google" loading={busy} onPress={google} />
        )}
        {error && (
          <T v="caption" color={c.danger} center>
            {error}
          </T>
        )}
        <Button
          label="Explore as guest"
          kind="ghost"
          onPress={() => {
            setIntroSeen();
            setGuest(true);
            router.replace('/');
          }}
        />
        <T v="caption" mute center>
          Use the same Google account as techkriti.org: your registrations carry over.
        </T>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  orb: { width: 132, height: 132, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', marginBottom: space.lg },
});
