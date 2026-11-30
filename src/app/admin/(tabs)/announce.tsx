import { useEffect, useRef, useState } from 'react';
import { ScrollView, Switch, TextInput, View } from 'react-native';

import { AdminHeader } from '@/components/AdminHeader';
import { Badge, Button, Card, Chip, Icon, Row, Screen, SectionHeader, T } from '@/components/ui';
import { catalog } from '@/data';
import { istTime } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/registrations';
import { backend } from '@/services/backend';
import { useSession } from '@/store/session';
import { font, radius, space, useTheme } from '@/theme';

const UNDO_SECONDS = 10;

const TOPICS = [
  { key: '', label: 'No push' },
  { key: 'all', label: 'Everyone' },
  { key: 'day1', label: 'Day 1' },
  { key: 'day2', label: 'Day 2' },
  { key: 'day3', label: 'Day 3' },
  { key: 'day4', label: 'Day 4' },
  ...catalog.map((i) => ({ key: `event_${i.key}`, label: i.name })),
];

export default function Announce() {
  const { c } = useTheme();
  const announcements = useSession((s) => s.announcements);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [alert, setAlert] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [topic, setTopic] = useState('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => void (timer.current && clearInterval(timer.current)), []);

  const valid = title.trim().length >= 3 && body.trim().length >= 3;

  async function start() {
    if (topic === 'all' && !(await confirm('Push to EVERYONE?', 'Every app user gets a notification. Max one global push per 10 minutes.', 'Yes, everyone'))) return;
    setError(null);
    setCountdown(UNDO_SECONDS);
    timer.current = setInterval(() => {
      setCountdown((n) => {
        if (n === null) return null;
        if (n <= 1) {
          clearInterval(timer.current!);
          void send();
          return null;
        }
        return n - 1;
      });
    }, 1000);
  }

  function undo() {
    if (timer.current) clearInterval(timer.current);
    setCountdown(null);
  }

  async function send() {
    try {
      await backend.postAnnouncement({
        title,
        body,
        type: alert ? 'ALERT' : 'INFO',
        pinned,
        pushTopic: topic || undefined,
      });
      setTitle('');
      setBody('');
      setPinned(false);
      setAlert(false);
      setTopic('');
    } catch (e) {
      setError(friendlyError(e));
    }
  }

  const input = {
    color: c.text,
    fontFamily: font.body,
    fontSize: 15,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: c.border,
    backgroundColor: c.surfaceHi,
    padding: space.md,
  };

  return (
    <Screen>
      <AdminHeader title="Announce" />
      <Card>
        <TextInput value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={c.textMute} maxLength={80} style={[input, { fontFamily: font.bodyBold }]} />
        <TextInput value={body} onChangeText={setBody} placeholder="Message" placeholderTextColor={c.textMute} multiline maxLength={400} style={[input, { minHeight: 90 }]} />
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="body">Alert (amber, high priority)</T>
          <Switch value={alert} onValueChange={setAlert} trackColor={{ true: c.warning }} />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T v="body">Pin to top</T>
          <Switch value={pinned} onValueChange={setPinned} trackColor={{ true: c.accent }} />
        </Row>
        <T v="label" mute>
          Push notification
        </T>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {TOPICS.map((t) => (
            <Chip key={t.key} label={t.label} active={topic === t.key} color={t.key === 'all' ? c.danger : undefined} onPress={() => setTopic(t.key)} />
          ))}
        </ScrollView>

        {valid && (
          <View style={{ borderRadius: radius.md, borderWidth: 1, borderColor: c.border, padding: space.md, gap: 4 }}>
            <T v="label" mute>
              Preview
            </T>
            <Badge label={alert ? 'Alert' : 'Info'} color={alert ? c.warning : c.accent2} />
            <T v="title">{title}</T>
            <T v="caption" dim>
              {body}
            </T>
          </View>
        )}
        {error && (
          <T v="caption" color={c.danger}>
            {error}
          </T>
        )}
        {countdown !== null ? (
          <Button label={`Sending in ${countdown}s · Undo`} kind="secondary" icon="arrow-undo" onPress={undo} />
        ) : (
          <Button label={topic ? 'Publish + push' : 'Publish'} kind="danger" icon="send" disabled={!valid} onPress={start} />
        )}
      </Card>

      <SectionHeader title="Published" />
      {announcements.map((a) => (
        <Card key={a.id}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={6}>
              {a.pinned && <Icon name="pin" size={14} color={c.warning} />}
              <Badge label={a.type} color={a.type === 'ALERT' ? c.warning : c.accent2} />
              <T v="caption" mute>
                {istTime(a.createdAt)}
              </T>
            </Row>
            <T
              v="caption"
              color={c.danger}
              onPress={async () => {
                if (await confirm('Delete announcement?', a.title, 'Delete', true)) await backend.deleteAnnouncement(a.id);
              }}>
              Delete
            </T>
          </Row>
          <T v="title">{a.title}</T>
          <T v="caption" dim>
            {a.body}
          </T>
        </Card>
      ))}
    </Screen>
  );
}
