import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, TextInput, View } from 'react-native';

import { AdminHeader } from '@/components/AdminHeader';
import { Button, Card, Row, Screen, SectionHeader, T } from '@/components/ui';
import { istTime } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/registrations';
import { backend } from '@/services/backend';
import { useSession } from '@/store/session';
import { font, radius, space, useTheme } from '@/theme';
import type { AdminStats, AuditEntry } from '@/types';

export default function AdminHome() {
  // Volunteers can't read the stats/audit; their home is the scanner.
  const volunteer = useSession((s) => s.user?.role === 'volunteer');
  return volunteer ? <Redirect href="/admin/scan" /> : <AdminLive />;
}

function AdminLive() {
  const { c } = useTheme();
  const superadmin = useSession((s) => s.user?.role === 'superadmin');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      setStats(await backend.getStats());
      setStatsError(null);
    } catch (e) {
      setStatsError(friendlyError(e));
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    // Count queries cost reads, so refresh on demand rather than live.
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => backend.watchAudit(setAudit), []);

  return (
    <Screen refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={c.admin} />}>
      <AdminHeader title="Live" />

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        <Stat label="Participants" value={stats?.users} />
        <Stat label="Registrations" value={stats?.registrations} />
        <Stat label="Verified passes" value={stats?.verifiedPasses} />
        <Stat label="Check-ins today" value={stats?.checkinsToday} />
      </View>
      {statsError && (
        <T v="caption" color={c.danger}>
          {statsError}
        </T>
      )}
      <Button label="Refresh numbers" kind="secondary" icon="refresh" onPress={load} loading={refreshing} />

      <EmergencyControl />

      {superadmin && <TeamRoles />}

      <SectionHeader title="Audit log" />
      {audit.length === 0 ? (
        <T v="caption" mute>
          No organiser actions yet. Every change made here is recorded.
        </T>
      ) : (
        audit.map((a) => (
          <Row key={a.id} style={{ alignItems: 'flex-start' }}>
            <T v="caption" mute style={{ width: 44 }}>
              {istTime(a.at)}
            </T>
            <T v="caption" style={{ flex: 1 }}>
              <T v="caption" color={c.admin}>
                {a.who}
              </T>{' '}
              {a.action} · {a.target}
            </T>
          </Row>
        ))
      )}
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value?: number }) {
  return (
    <Card style={{ flexGrow: 1, flexBasis: '45%' }}>
      <T v="label" mute>
        {label}
      </T>
      <T v="h1">{value === undefined ? '—' : value.toLocaleString('en-IN')}</T>
    </Card>
  );
}

/** Superadmin: grant/revoke organiser roles by Google account email (callable setRole). */
function TeamRoles() {
  const { c } = useTheme();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());

  async function apply(role: 'admin' | 'volunteer' | null) {
    const e = email.trim().toLowerCase();
    const what = role ? `make ${e} a ${role}` : `remove all organiser roles from ${e}`;
    if (!(await confirm('Change role?', `This will ${what}. They must sign out and in again.`, 'Apply', !role))) return;
    setBusy(true);
    setMsg(null);
    try {
      await backend.setRole(e, role);
      setMsg({ ok: true, text: `Done: ${what}.` });
      setEmail('');
    } catch (err) {
      setMsg({ ok: false, text: friendlyError(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <T v="title">Team & roles</T>
      <T v="caption" dim>
        Volunteers can only scan passes and set food crowd levels. Admins can do everything except roles.
      </T>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="their.google.account@gmail.com"
        placeholderTextColor={c.textMute}
        autoCapitalize="none"
        keyboardType="email-address"
        accessibilityLabel="Organiser email"
        style={{
          color: c.text,
          fontFamily: font.body,
          fontSize: 15,
          minHeight: 46,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.surfaceHi,
          paddingHorizontal: space.md,
        }}
      />
      <Row gap={space.sm}>
        <Button label="Volunteer" kind="secondary" disabled={!valid} loading={busy} onPress={() => apply('volunteer')} style={{ flex: 1 }} />
        <Button label="Admin" kind="danger" disabled={!valid} loading={busy} onPress={() => apply('admin')} style={{ flex: 1 }} />
      </Row>
      <Button label="Remove role" kind="ghost" disabled={!valid} onPress={() => apply(null)} />
      {msg && (
        <T v="caption" color={msg.ok ? c.success : c.danger}>
          {msg.text}
        </T>
      )}
    </Card>
  );
}

function EmergencyControl() {
  const { c } = useTheme();
  const current = useSession((s) => s.config.emergencyBanner);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  async function set(value: string | null) {
    const ok = value
      ? await confirm('Show emergency banner?', `Everyone sees this at the top of the app:\n\n“${value}”`, 'Show to everyone')
      : await confirm('Remove banner?', 'The emergency banner disappears for everyone.', 'Remove');
    if (!ok) return;
    setBusy(true);
    try {
      await backend.setEmergencyBanner(value);
      setText('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card accent={current ? c.danger : undefined}>
      <T v="title">Emergency banner</T>
      {current ? (
        <>
          <T v="body" color={c.danger}>
            Live: “{current}”
          </T>
          <Button label="Remove banner" kind="secondary" loading={busy} onPress={() => set(null)} />
        </>
      ) : (
        <>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="e.g. Pronite moved to OAT, gates open 7:30"
            placeholderTextColor={c.textMute}
            multiline
            style={{
              color: c.text,
              fontFamily: font.body,
              fontSize: 15,
              minHeight: 64,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.surfaceHi,
              padding: space.md,
            }}
          />
          <Button label="Show to everyone" kind="danger" icon="megaphone" disabled={text.trim().length < 5} loading={busy} onPress={() => set(text.trim())} />
        </>
      )}
    </Card>
  );
}
