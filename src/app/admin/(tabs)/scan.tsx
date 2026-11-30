import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useRef, useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';

import { AdminHeader } from '@/components/AdminHeader';
import { Button, Card, Chip, Icon, Row, Screen, T } from '@/components/ui';
import { pois } from '@/data';
import { friendlyError } from '@/lib/registrations';
import { backend } from '@/services/backend';
import { font, radius, space, useTheme } from '@/theme';
import type { CheckinResult } from '@/types';

// Gates first (main entry), then venues for per-event check-in.
const GATES = [...pois.filter((p) => p.type === 'gate'), ...pois.filter((p) => p.type === 'venue')].map((p) => ({
  id: p.id,
  label: p.aliases?.[0] ?? p.name.split(' (')[0],
}));

/** Parse our pass QR: `TK27|<tkId>|<uid>[|<sig>]`, or a bare TK27-XXXXXX typed in. */
function parseTkId(raw: string): string | null {
  const s = raw.trim().toUpperCase();
  const fromQr = s.startsWith('TK27|') ? s.split('|')[1] : s;
  return /^TK27-[A-Z0-9]{6}$/.test(fromQr) ? fromQr : null;
}

export default function Scan() {
  const { c } = useTheme();
  const [perm, requestPerm] = useCameraPermissions();
  const [gate, setGate] = useState(GATES[0]?.id ?? 'gate-main');
  const [manual, setManual] = useState('');
  const [result, setResult] = useState<(CheckinResult & { tkId: string }) | { error: string } | null>(null);
  const busy = useRef(false);
  const lastCode = useRef<{ code: string; at: number } | null>(null);

  async function handle(raw: string) {
    if (busy.current) return;
    // Cameras fire many times per second for the same code.
    if (lastCode.current && lastCode.current.code === raw && Date.now() - lastCode.current.at < 3000) return;
    lastCode.current = { code: raw, at: Date.now() };
    const tkId = parseTkId(raw);
    if (!tkId) return setResult({ error: 'Not a Techkriti pass QR.' });
    busy.current = true;
    try {
      const r = await backend.checkin(tkId, gate);
      setResult({ ...r, tkId });
      if (Platform.OS !== 'web') {
        const ok = r.status === 'ok' && r.pass?.verified;
        Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
      }
    } catch (e) {
      setResult({ error: friendlyError(e) });
    } finally {
      busy.current = false;
    }
  }

  return (
    <Screen>
      <AdminHeader title="Scan passes" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {GATES.map((g) => (
          <Chip key={g.id} label={g.label} icon="location" active={gate === g.id} color={c.admin} onPress={() => setGate(g.id)} />
        ))}
      </ScrollView>

      <View style={{ height: 280, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
        {perm?.granted ? (
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => void handle(data)}
          />
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.lg }}>
            <Icon name="camera-outline" size={36} color={c.textMute} />
            <T v="caption" dim center>
              Camera access is needed to scan passes.
            </T>
            <Button label="Allow camera" kind="secondary" onPress={requestPerm} />
          </View>
        )}
      </View>

      <ResultCard result={result} />

      <Card>
        <T v="label" mute>
          Or type the Techkriti ID
        </T>
        <Row>
          <TextInput
            value={manual}
            onChangeText={(t) => setManual(t.toUpperCase())}
            placeholder="TK27-XXXXXX"
            placeholderTextColor={c.textMute}
            autoCapitalize="characters"
            maxLength={11}
            onSubmitEditing={() => handle(manual)}
            style={{
              flex: 1,
              minWidth: 0,
              color: c.text,
              fontFamily: font.bodyMed,
              fontSize: 16,
              minHeight: 48,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.surfaceHi,
              paddingHorizontal: space.md,
              letterSpacing: 1,
            }}
          />
          <Button label="Check" kind="danger" onPress={() => handle(manual)} style={{ width: 92, flexShrink: 0 }} />
        </Row>
        {__DEV__ && (
          <T v="caption" mute>
            Demo IDs: TK27-DEMO01 (valid) · TK27-DEMO02 (unpaid)
          </T>
        )}
      </Card>
    </Screen>
  );
}

function ResultCard({ result }: { result: (CheckinResult & { tkId: string }) | { error: string } | null }) {
  const { c } = useTheme();
  if (!result) return null;
  if ('error' in result)
    return (
      <Card accent={c.danger} style={{ backgroundColor: c.danger + '18' }}>
        <T v="title" color={c.danger}>
          {result.error}
        </T>
      </Card>
    );

  const { status, pass, tkId } = result;
  let tone = c.danger;
  let icon: 'checkmark-circle' | 'close-circle' | 'time' | 'repeat' = 'close-circle';
  let headline = 'No such pass';
  let sub = tkId;
  if (status === 'queued') {
    tone = c.warning;
    icon = 'time';
    headline = 'Offline: scan queued';
    sub = `${tkId} · NOT verified. Ask for the pass on screen.`;
  } else if (pass && !pass.verified) {
    headline = 'Pass not verified';
    sub = `${pass.name} · ${tkId} · send to help desk`;
  } else if (pass && status === 'duplicate') {
    tone = c.warning;
    icon = 'repeat';
    headline = 'Already checked in here today';
    sub = `${pass.name} · ${tkId}`;
  } else if (pass) {
    tone = c.success;
    icon = 'checkmark-circle';
    headline = 'Valid pass';
    sub = `${pass.name} · ${tkId}`;
  }
  return (
    <Card accent={tone} style={{ backgroundColor: tone + '18' }}>
      <Row gap={space.md}>
        <Icon name={icon} size={44} color={tone} />
        <View style={{ flex: 1 }}>
          <T v="h2" color={tone}>
            {headline}
          </T>
          <T v="caption" dim>
            {sub}
          </T>
        </View>
      </Row>
    </Card>
  );
}
