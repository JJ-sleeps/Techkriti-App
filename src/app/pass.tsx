import * as Brightness from 'expo-brightness';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppBackdrop, Button, Glass, Icon, Row, StatusPill, T } from '@/components/ui';
import { FEST_DAYS } from '@/lib/clock';
import { backend } from '@/services/backend';
import { passVerified, useSession } from '@/store/session';
import { radius, space, useTheme } from '@/theme';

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
      <AppBackdrop />
      <Row style={{ paddingHorizontal: space.lg, justifyContent: 'space-between' }}>
        <T v="eyebrow" mute>
          Show this at the gate
        </T>
        <Pressable onPress={() => router.back()} accessibilityLabel="Close pass" hitSlop={12}>
          <Glass radius={20} interactive style={styles.close}>
            <Icon name="close" size={22} />
          </Glass>
        </Pressable>
      </Row>

      <View style={styles.center}>
        {!profile ? (
          <View style={{ gap: space.md, alignItems: 'center', padding: space.xl }}>
            <Icon name="qr-code-outline" size={64} color={c.textMute} />
            <T v="h2" center>
              Sign in to see your pass
            </T>
            <Button label="Continue with Google" icon="logo-google" onPress={() => backend.signInWithGoogle().catch(() => {})} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : (
          <View style={[styles.ticket, { backgroundColor: c.surface, borderColor: c.border }]}>
            {/* header */}
            <View style={[styles.ticketHead, { borderBottomColor: c.border }]}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="eyebrow" mute>
                  Techkriti’27 — IIT Kanpur
                </T>
                <StatusPill
                  label={verified ? 'Valid' : payment?.status === 'submitted' ? 'In review' : 'Unverified'}
                  color={verified ? c.success : c.signal}
                />
              </Row>
              <T v="h1">Festival Pass</T>
            </View>

            {/* QR */}
            <View style={{ alignItems: 'center', paddingVertical: space.xl }}>
              <View style={styles.qr}>
                <QRCode value={qrValue} size={210} backgroundColor="#fff" color="#08080D" ecl="M" />
              </View>
            </View>

            {/* perforation */}
            <View style={styles.perfRow}>
              <View style={[styles.notch, { left: -14, backgroundColor: c.bg, borderColor: c.border }]} />
              <View style={[styles.perf, { borderColor: c.border }]} />
              <View style={[styles.notch, { right: -14, backgroundColor: c.bg, borderColor: c.border }]} />
            </View>

            {/* stub */}
            <View style={styles.stub}>
              <Field label="Name" value={profile.name} wide />
              <Field label="Techkriti ID" value={profile.tkId} mono />
              <Field label="Valid" value={`${fmt(FEST_DAYS[0])} → ${fmt(FEST_DAYS[3])}`} mono />
              {!verified && (
                <T v="caption" color={c.warning} style={{ width: '100%' }}>
                  Payment not verified yet. Show this at the help desk.
                </T>
              )}
            </View>
          </View>
        )}
      </View>
      <T v="caption" mute center style={{ paddingHorizontal: space.xl }}>
        Works offline. Brightness is raised while this screen is open.
      </T>
    </View>
  );
}

const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const fmt = (d: string) => `${d.slice(8)} ${MON[Number(d.slice(5, 7)) - 1]}`;

function Field({ label, value, mono, wide }: { label: string; value: string; mono?: boolean; wide?: boolean }) {
  return (
    <View style={{ width: wide ? '100%' : '48%', gap: 2 }}>
      <T v="eyebrow" mute style={{ fontSize: 10 }}>
        {label}
      </T>
      <T v={mono ? 'mono' : 'title'} selectable numberOfLines={1} style={mono ? { fontSize: 14 } : undefined}>
        {value}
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
  ticket: { width: '100%', maxWidth: 360, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'visible' },
  ticketHead: { padding: space.xl, paddingBottom: space.lg, gap: space.xs, borderBottomWidth: StyleSheet.hairlineWidth },
  qr: { backgroundColor: '#fff', padding: space.md, borderRadius: radius.md },
  perfRow: { height: 28, justifyContent: 'center' },
  perf: { marginHorizontal: space.xl, borderTopWidth: 2, borderStyle: 'dashed' },
  notch: { position: 'absolute', top: 0, width: 28, height: 28, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth },
  stub: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.md, padding: space.xl, paddingTop: space.md },
});
