import { useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';

import { AdminHeader } from '@/components/AdminHeader';
import { Button, Card, Chip, Icon, Row, Screen, SectionHeader, T } from '@/components/ui';
import { catalog } from '@/data';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/registrations';
import { backend } from '@/services/backend';
import { useSession } from '@/store/session';
import { font, radius, space, useTheme } from '@/theme';
import type { Match, ResultDoc } from '@/types';

const competitions = catalog.filter((i) => i.kind === 'competition' || i.kind === 'hackathon');

export default function AdminResults() {
  const [key, setKey] = useState(competitions[0]?.key ?? '');
  const item = competitions.find((i) => i.key === key);
  const [classKey, setClassKey] = useState<string | undefined>(item?.types?.[0]?.classKey);
  const cls = item?.types?.find((t) => t.classKey === classKey);
  const docId = cls ? `${key}-${cls.classKey}` : key;

  return (
    <Screen>
      <AdminHeader title="Results" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {competitions.map((i) => (
          <Chip
            key={i.key}
            label={i.name}
            active={key === i.key}
            onPress={() => {
              setKey(i.key);
              setClassKey(i.types?.[0]?.classKey);
            }}
          />
        ))}
      </ScrollView>
      {item?.types && (
        <Row gap={space.sm}>
          {item.types.map((t) => (
            <Chip key={t.classKey} label={t.name} active={classKey === t.classKey} onPress={() => setClassKey(t.classKey)} />
          ))}
        </Row>
      )}
      {/* key → fresh draft when switching competition/class */}
      <Editor key={docId} docId={docId} eventKey={key} label={cls?.name} />
    </Screen>
  );
}

type Draft = Omit<ResultDoc, 'updatedAt'>;
let nextId = 1;
const newId = () => `m${Date.now().toString(36)}${nextId++}`;

function Editor({ docId, eventKey, label }: { docId: string; eventKey: string; label?: string }) {
  const { c } = useTheme();
  const existing = useSession((s) => s.results[docId]);
  const [d, setD] = useState<Draft>(() =>
    existing
      ? { eventKey: existing.eventKey, label: existing.label, standings: existing.standings, rounds: existing.rounds, final: existing.final }
      : { eventKey, label, standings: [], rounds: [], final: false },
  );
  const [notify, setNotify] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const setStanding = (i: number, patch: Partial<Draft['standings'][number]>) =>
    setD((p) => ({ ...p, standings: p.standings.map((s, k) => (k === i ? { ...s, ...patch } : s)) }));
  const setMatch = (ri: number, mi: number, patch: Partial<Match>) =>
    setD((p) => ({
      ...p,
      rounds: p.rounds.map((r, k) => (k === ri ? { ...r, matches: r.matches.map((m, j) => (j === mi ? { ...m, ...patch } : m)) } : r)),
    }));

  async function save() {
    const clean: Draft = {
      ...d,
      standings: d.standings.filter((s) => s.name.trim()).map((s, i) => ({ rank: i + 1, name: s.name.trim(), score: s.score?.trim() || undefined })),
      rounds: d.rounds
        .filter((r) => r.name.trim())
        .map((r) => ({ name: r.name.trim(), matches: r.matches.filter((m) => m.a.trim() || m.b.trim()) })),
    };
    if (notify && !(await confirm('Save and notify?', 'Everyone registered for this competition gets a push.', 'Save + notify'))) return;
    setBusy(true);
    setMsg(null);
    try {
      await backend.saveResult(docId, clean, notify);
      setMsg({ ok: true, text: notify ? 'Saved and registrants notified.' : 'Saved. Live in the app now.' });
    } catch (e) {
      setMsg({ ok: false, text: friendlyError(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SectionHeader title="Leaderboard" />
      <Card>
        {d.standings.length === 0 && (
          <T v="caption" mute>
            For scored events (coding, quizzes). Top row = rank 1.
          </T>
        )}
        {d.standings.map((s, i) => (
          <Row key={i}>
            <T v="title" style={{ width: 22 }}>
              {i + 1}
            </T>
            <Field value={s.name} onChange={(v) => setStanding(i, { name: v })} placeholder="Team / name" flex={2} />
            <Field value={s.score ?? ''} onChange={(v) => setStanding(i, { score: v })} placeholder="Score" flex={1} />
            <IconBtn icon="trash-outline" color={c.danger} label="Remove row" onPress={() => setD((p) => ({ ...p, standings: p.standings.filter((_, k) => k !== i) }))} />
          </Row>
        ))}
        <Button
          label="Add row"
          kind="secondary"
          icon="add"
          onPress={() => setD((p) => ({ ...p, standings: [...p.standings, { rank: p.standings.length + 1, name: '' }] }))}
        />
      </Card>

      <SectionHeader title="Knockout rounds" />
      {d.rounds.map((r, ri) => (
        <Card key={ri}>
          <Row>
            <Field
              value={r.name}
              onChange={(v) => setD((p) => ({ ...p, rounds: p.rounds.map((x, k) => (k === ri ? { ...x, name: v } : x)) }))}
              placeholder="Round name (e.g. Quarterfinals)"
              flex={1}
            />
            <IconBtn icon="trash-outline" color={c.danger} label="Remove round" onPress={() => setD((p) => ({ ...p, rounds: p.rounds.filter((_, k) => k !== ri) }))} />
          </Row>
          {r.matches.map((m, mi) => (
            <View key={m.id} style={{ gap: 6, padding: space.sm, borderRadius: radius.sm, backgroundColor: c.surfaceHi }}>
              <Row>
                <Field value={m.a} onChange={(v) => setMatch(ri, mi, { a: v })} placeholder="Team A" flex={1} />
                <T v="caption" mute>
                  vs
                </T>
                <Field value={m.b} onChange={(v) => setMatch(ri, mi, { b: v })} placeholder="Team B" flex={1} />
              </Row>
              <Row style={{ flexWrap: 'wrap' }}>
                <T v="caption" dim>
                  Winner
                </T>
                <Chip label="A" active={m.winner === 'a'} color={c.success} onPress={() => setMatch(ri, mi, { winner: m.winner === 'a' ? undefined : 'a' })} />
                <Chip label="B" active={m.winner === 'b'} color={c.success} onPress={() => setMatch(ri, mi, { winner: m.winner === 'b' ? undefined : 'b' })} />
                <Field value={m.score ?? ''} onChange={(v) => setMatch(ri, mi, { score: v })} placeholder="KO 1:42" flex={1} />
                <IconBtn
                  icon="close"
                  color={c.textMute}
                  label="Remove match"
                  onPress={() =>
                    setD((p) => ({ ...p, rounds: p.rounds.map((x, k) => (k === ri ? { ...x, matches: x.matches.filter((_, j) => j !== mi) } : x)) }))
                  }
                />
              </Row>
            </View>
          ))}
          <Button
            label="Add match"
            kind="secondary"
            icon="add"
            onPress={() =>
              setD((p) => ({ ...p, rounds: p.rounds.map((x, k) => (k === ri ? { ...x, matches: [...x.matches, { id: newId(), a: '', b: '' }] } : x)) }))
            }
          />
        </Card>
      ))}
      <Button label="Add round" kind="secondary" icon="git-network-outline" onPress={() => setD((p) => ({ ...p, rounds: [...p.rounds, { name: '', matches: [] }] }))} />

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="body">Final results</T>
          <Switch value={d.final} onValueChange={(final) => setD((p) => ({ ...p, final }))} trackColor={{ true: c.success }} />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="body">Notify registrants</T>
          <Switch value={notify} onValueChange={setNotify} trackColor={{ true: c.admin }} />
        </Row>
        {msg && (
          <T v="caption" color={msg.ok ? c.success : c.danger}>
            {msg.text}
          </T>
        )}
        <Button label="Save results" kind="danger" icon="cloud-upload-outline" loading={busy} onPress={save} />
      </Card>
    </>
  );
}

function Field({ value, onChange, placeholder, flex }: { value: string; onChange: (v: string) => void; placeholder: string; flex: number }) {
  const { c } = useTheme();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={c.textMute}
      accessibilityLabel={placeholder}
      style={{
        flex,
        minWidth: 0,
        color: c.text,
        fontFamily: font.body,
        fontSize: 14,
        minHeight: 40,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.surface,
        paddingHorizontal: space.sm,
      }}
    />
  );
}

function IconBtn({ icon, color, label, onPress }: { icon: 'trash-outline' | 'close'; color: string; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={{ width: 36, height: 40, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={18} color={color} />
    </Pressable>
  );
}
