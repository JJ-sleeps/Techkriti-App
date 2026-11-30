import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ResultsView } from '@/components/ResultsView';
import { SlotRow } from '@/components/SlotRow';
import { AppBackdrop, Badge, Button, Card, Chip, Empty, Glass, Icon, Row, SectionHeader, T } from '@/components/ui';
import { catalogFor, useLiveSlots } from '@/data';
import { eventIdFor, friendlyError, TEAM_CODE_RE } from '@/lib/registrations';
import { backend } from '@/services/backend';
import { passVerified, useSession } from '@/store/session';
import { font, radius, space, useTheme } from '@/theme';

type Mode = 'solo' | 'create' | 'join';

export default function CompetitionDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const item = catalogFor(id);
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { slots, now } = useLiveSlots();

  if (!item) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, padding: space.lg, paddingTop: insets.top + space.xl }}>
        <Empty icon="alert-circle-outline" title="Competition not found">
          <Button label="Back" kind="secondary" onPress={() => router.back()} />
        </Empty>
      </View>
    );
  }
  const accent = c.textDim;
  const rounds = slots.filter((s) => s.eventId === item.id);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
    <AppBackdrop />
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + space.xxl }}>
      <View style={[styles.hero, { paddingTop: insets.top + space.md, borderBottomColor: c.border, borderBottomWidth: StyleSheet.hairlineWidth }]}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/competitions'))} hitSlop={12} accessibilityLabel="Back" style={{ alignSelf: 'flex-start', marginBottom: space.sm }}>
          <Glass radius={20} interactive style={styles.back}>
            <Icon name="chevron-back" size={22} />
          </Glass>
        </Pressable>
        <T v="label" mute>{item.category}</T>
        <T v="hero">{item.name}</T>
        <T v="body" dim>
          {item.line}
        </T>
        <Row gap={space.lg} style={{ marginTop: space.sm }}>
          <Stat label="Prize" value={item.prize ?? 'TBA'} />
          <Stat label="Team" value={item.team.min === item.team.max ? `${item.team.max}` : `${item.team.min}–${item.team.max}`} />
          <Stat label="Status" value={item.open ? 'Open' : 'Closed'} />
        </Row>
      </View>

      <View style={{ padding: space.lg, gap: space.lg, maxWidth: 720, width: '100%', alignSelf: 'center' }}>
        <RegisterCard itemId={item.id} />

        <SectionHeader title="About" />
        <T v="body" dim>
          {item.description}
        </T>

        {item.psUrl && (
          <Button label="Problem statement (PDF)" icon="document-text-outline" kind="secondary" onPress={() => WebBrowser.openBrowserAsync(item.psUrl!)} />
        )}

        <CompetitionResults eventKey={item.key} />

        {rounds.length > 0 && (
          <>
            <SectionHeader title="Rounds" />
            {rounds.map((s) => (
              <SlotRow key={s.id} slot={s} now={now} />
            ))}
          </>
        )}

        {item.rules && (
          <>
            <SectionHeader title="Rules" />
            <Card>
              {item.rules.map((r, i) => (
                <Row key={i} gap={space.sm} style={{ alignItems: 'flex-start' }}>
                  <T v="body" color={accent}>
                    •
                  </T>
                  <T v="body" dim style={{ flex: 1 }}>
                    {r}
                  </T>
                </Row>
              ))}
            </Card>
          </>
        )}

        {item.contacts && (
          <>
            <SectionHeader title="Contacts" />
            {item.contacts.map((p) => (
              <Card key={p.phone} onPress={() => Linking.openURL(`tel:${p.phone}`)}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T v="title">{p.name}</T>
                  <Icon name="call" size={18} color={c.accent} />
                </Row>
              </Card>
            ))}
          </>
        )}
      </View>
    </ScrollView>
    </View>
  );
}

function CompetitionResults({ eventKey }: { eventKey: string }) {
  const all = useSession((s) => s.results);
  const mine = Object.values(all)
    .filter((r) => r.eventKey === eventKey)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  if (mine.length === 0) return null;
  return (
    <>
      <SectionHeader title="Results" />
      {mine.map((r) => (
        <ResultsView key={`${r.eventKey}-${r.label}`} r={r} />
      ))}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View>
      <T v="label" mute>
        {label}
      </T>
      <T v="h2">{value}</T>
    </View>
  );
}

function RegisterCard({ itemId }: { itemId: string }) {
  const item = catalogFor(itemId)!;
  const { c } = useTheme();
  const user = useSession((s) => s.user);
  const profile = useSession((s) => s.profile);
  const verified = useSession(passVerified);
  const registrations = useSession((s) => s.registrations);

  const solo = item.team.max === 1;
  const [mode, setMode] = useState<Mode>(solo ? 'solo' : 'create');
  const [classKey, setClassKey] = useState(item.types?.[0]?.classKey);
  const [teamName, setTeamName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newCode, setNewCode] = useState<string | null>(null);

  const eventId = eventIdFor(item, classKey);
  const mine = registrations.filter((r) => r.eventId === item.id || r.eventId.startsWith(item.id + ':'));
  const current = mine.find((r) => r.eventId === eventId);

  if (!item.open) return <Card><T v="title">Registration is closed.</T></Card>;
  if (!user || !profile)
    return (
      <Card>
        <T v="title">Sign in to register</T>
        <T v="caption" dim>
          Use the same Google account as techkriti.org. Your registrations sync across both.
        </T>
        <Button
          label="Continue with Google"
          icon="logo-google"
          loading={busy}
          onPress={async () => {
            setBusy(true);
            try {
              await backend.signInWithGoogle();
            } catch (e) {
              setError(friendlyError(e));
            } finally {
              setBusy(false);
            }
          }}
        />
        {error && (
          <T v="caption" color={c.danger}>
            {error}
          </T>
        )}
      </Card>
    );

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      if (mode === 'solo') await backend.registerIndividual(profile!, eventId, verified);
      else if (mode === 'create') {
        if (teamName.trim().length < 2) throw new Error('Give your team a name.');
        setNewCode(await backend.createTeam(profile!, eventId, teamName, item.team.max, verified));
      } else {
        const k = code.trim().toUpperCase();
        if (!TEAM_CODE_RE.test(k)) throw new Error('Team codes are 6 letters/numbers.');
        await backend.joinTeam(profile!, k, eventId, verified);
      }
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card accent={current ? c.success : undefined}>
      {item.types && (
        <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
          {item.types.map((t) => (
            <Chip key={t.classKey} label={t.name} active={classKey === t.classKey} onPress={() => setClassKey(t.classKey)} />
          ))}
        </Row>
      )}

      {current ? (
        <>
          <Row gap={6}>
            <Icon name="checkmark-circle" size={22} color={c.success} />
            <T v="h2">You’re registered</T>
          </Row>
          <Badge
            label={current.status === 'confirmed' ? 'Confirmed' : 'Pending: Festival Pass not verified yet'}
            color={current.status === 'confirmed' ? c.success : c.warning}
          />
          {current.teamId && <TeamBox code={current.teamId} highlight={newCode === current.teamId} />}
        </>
      ) : (
        <>
          <T v="h2">Register</T>
          {!solo && (
            <Row gap={space.sm}>
              <Chip label="Create team" active={mode === 'create'} onPress={() => setMode('create')} />
              <Chip label="Join with code" active={mode === 'join'} onPress={() => setMode('join')} />
              {item.team.min === 1 && <Chip label="Solo" active={mode === 'solo'} onPress={() => setMode('solo')} />}
            </Row>
          )}
          {mode === 'create' && <Field value={teamName} onChange={setTeamName} placeholder="Team name" />}
          {mode === 'join' && <Field value={code} onChange={(t) => setCode(t.toUpperCase())} placeholder="6-character team code" autoCapitalize="characters" maxLength={6} />}
          {!verified && (
            <T v="caption" color={c.warning}>
              Your registration stays “pending” until your Festival Pass payment is verified.
            </T>
          )}
          {error && (
            <T v="caption" color={c.danger}>
              {error}
            </T>
          )}
          <Button
            label={mode === 'join' ? 'Join team' : mode === 'create' ? 'Create team & register' : 'Register'}
            loading={busy}
            onPress={submit}
          />
        </>
      )}
    </Card>
  );
}

function TeamBox({ code, highlight }: { code: string; highlight?: boolean }) {
  const { c } = useTheme();
  const [team, setTeam] = useState<{ name: string; names: string[]; maxSize: number } | null>(null);
  // Live team roster (members joining show up instantly).
  useEffect(() => backend.watchTeam(code, setTeam), [code]);
  return (
    <View style={[styles.team, { borderColor: highlight ? c.accent : c.border, backgroundColor: c.surfaceHi }]}>
      <T v="label" mute>
        Team code (share with teammates)
      </T>
      <T v="hero" selectable style={{ letterSpacing: 6 }}>
        {code}
      </T>
      {team && (
        <T v="caption" dim>
          {team.name} · {team.names.length}/{team.maxSize} · {team.names.join(', ')}
        </T>
      )}
    </View>
  );
}

function Field(props: {
  value: string;
  onChange: (t: string) => void;
  placeholder: string;
  autoCapitalize?: 'characters' | 'words';
  maxLength?: number;
}) {
  const { c } = useTheme();
  return (
    <TextInput
      value={props.value}
      onChangeText={props.onChange}
      placeholder={props.placeholder}
      placeholderTextColor={c.textMute}
      autoCapitalize={props.autoCapitalize}
      maxLength={props.maxLength}
      style={{
        color: c.text,
        fontFamily: font.bodyMed,
        fontSize: 16,
        minHeight: 48,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.surfaceHi,
        paddingHorizontal: space.md,
      }}
    />
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: space.lg, paddingBottom: space.xl, gap: space.sm },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  team: { borderWidth: 1, borderRadius: radius.md, padding: space.md, gap: 2 },
});
