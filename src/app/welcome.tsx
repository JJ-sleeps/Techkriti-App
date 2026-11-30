import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBackdrop, Button, Icon, Row, T, type IconName } from '@/components/ui';
import { friendlyError } from '@/lib/registrations';
import { backend } from '@/services/backend';
import { usePrefs } from '@/store/prefs';
import { space, useTheme } from '@/theme';

const SLIDES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'pulse-outline', title: 'Your fest, live', body: 'Delays, venue changes and results the moment they happen.' },
  { icon: 'bookmark-outline', title: 'Your own timeline', body: 'Save events, get “leave now” reminders, and see clashes before they happen.' },
  { icon: 'qr-code-outline', title: 'Pass in your pocket', body: 'Register, build teams and show your Festival Pass, even offline.' },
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
      <AppBackdrop />
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label" mute>
          Techkriti’27 — IIT Kanpur
        </T>
        <T v="mono" mute>
          {String(i + 1).padStart(2, '0')}/{String(SLIDES.length).padStart(2, '0')}
        </T>
      </Row>
      <View style={styles.center}>
        <Icon name={slide.icon} size={28} color={c.textDim} />
        <T v="hero" style={{ fontSize: 48, lineHeight: 52, letterSpacing: -1.6 }}>
          {slide.title}
        </T>
        <T v="body" dim style={{ maxWidth: 340, fontSize: 17, lineHeight: 25 }}>
          {slide.body}
        </T>
        <Row gap={6} style={{ marginTop: space.lg }}>
          {SLIDES.map((_, k) => (
            <View
              key={k}
              onTouchEnd={() => setI(k)}
              style={{ height: 2, width: 28, backgroundColor: k <= i ? c.text : c.border }}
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
  center: { flex: 1, justifyContent: 'center', gap: space.lg },
});
