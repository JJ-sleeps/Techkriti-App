import * as Brightness from 'expo-brightness';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Button, Icon, Row, T } from '@/components/ui';
import { FEST_DAYS } from '@/lib/clock';
import { backend } from '@/services/backend';
import { passVerified, useSession } from '@/store/session';
import { gradient, radius, space, useTheme } from '@/theme';

/** Fullscreen Festival Pass. Works offline (profile + payment are cached). */
export default function Pass() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const profile = useSession((s) => s.profile);
  const payment = useSession((s) => s.payment);
  const verified = useSession(passVerified);

  useMaxBrightness();
  const signed = useSignedQr(profile?.uid);

  // Signed (HMAC from issuePassToken) when we've fetched it once; unsigned fallback still scans via ID lookup.
  const qrValue = signed ?? (profile ? `TK27|${profile.tkId}|${profile.uid}` : '');

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + space.md, paddingBottom: insets.bottom + space.lg }}>
      <Row style={{ paddingHorizontal: space.lg, justifyContent: 'space-between' }}>
        <T v="h2">Festival Pass</T>
        <Pressable onPress={() => router.back()} accessibilityLabel="Close pass" hitSlop={12} style={[styles.close, { backgroundColor: c.surface }]}>
          <Icon name="close" size={22} />
        </Pressable>
      </Row>

      <View style={styles.center}>
        {!profile ? (
          <View style={{ gap: space.md, alignItems: 'center', padding: space.xl }}>
            <Icon name="qr-code-outline" size={64} color={c.textMute} />
            <T v="h2" center>
              Sign in to see your pass
            </T>
            <Button label="Continue with Google" icon="logo-google" onPress={() => router.replace('/welcome')} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : (
          <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
            <View style={[styles.glass, { backgroundColor: '#0A0A0F' + 'CC' }]}>
              <Row style={{ justifyContent: 'space-between', alignSelf: 'stretch' }}>
                <T v="label" color="#ffffffaa">
                  Techkriti’27 · IIT Kanpur
                </T>
                <Badge
                  label={verified ? 'Valid' : payment?.status === 'submitted' ? 'Under review' : 'Not verified'}
                  color={verified ? '#22C55E' : '#F5B300'}
                  icon={verified ? 'checkmark-circle' : 'time'}
                />
              </Row>
              <View style={styles.qr}>
                <QRCode value={qrValue} size={220} backgroundColor="#fff" color="#0A0A0F" ecl="M" />
              </View>
              <T v="h1" color="#fff" center>
                {profile.name}
              </T>
              <T v="title" color="#ffffffcc" center selectable style={{ letterSpacing: 2 }}>
                {profile.tkId}
              </T>
              <T v="caption" color="#ffffff99" center>
                {verified ? `Valid ${FEST_DAYS[0].slice(5)} → ${FEST_DAYS[3].slice(5)} · all 4 days` : 'Show this at the help desk if your payment is pending.'}
              </T>
            </View>
          </LinearGradient>
        )}
      </View>
      <T v="caption" mute center>
        Works offline. Brightness is raised while this screen is open.
      </T>
    </View>
  );
}

/** Fetch the signed QR once online and cache it (persisted) so the pass works offline. */
function useSignedQr(uid?: string) {
  const cached = useSession((s) => s.passQr);
  const hit = cached && cached.uid === uid ? cached.qr : null;
  useEffect(() => {
    if (!uid || hit) return;
    backend
      .issuePassToken()
      .then(({ qr }) => useSession.setState({ passQr: { uid, qr } }))
      .catch(() => {
        // offline or function not deployed yet → unsigned QR still works with the ID lookup
      });
  }, [uid, hit]);
  return hit;
}

function useMaxBrightness() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let prev: number | null = null;
    (async () => {
      try {
        const { granted } = await Brightness.requestPermissionsAsync();
        if (!granted) return;
        prev = await Brightness.getBrightnessAsync();
        await Brightness.setBrightnessAsync(1);
      } catch {}
    })();
    return () => {
      if (prev !== null) Brightness.setBrightnessAsync(prev).catch(() => {});
    };
  }, []);
}

const styles = StyleSheet.create({
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.lg },
  card: { borderRadius: radius.lg + 4, padding: 2, width: '100%', maxWidth: 380 },
  glass: { borderRadius: radius.lg, padding: space.xl, alignItems: 'center', gap: space.md },
  qr: { backgroundColor: '#fff', padding: space.md, borderRadius: radius.md },
});
