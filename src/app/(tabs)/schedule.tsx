import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { EmergencyBanner } from '@/components/EmergencyBanner';
import { SlotRow } from '@/components/SlotRow';
import { Card, Chip, Empty, Icon, Row, Screen, T } from '@/components/ui';
import { useLiveSlots } from '@/data';
import { FEST_DAYS, festDayOf, istTime } from '@/lib/clock';
import { findClashes } from '@/lib/schedule';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { space, useTheme } from '@/theme';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'mine', label: 'My Timeline', icon: 'star' as const },
  { key: 'competition', label: 'Competitions' },
  { key: 'hackathon', label: 'Hackathons' },
  { key: 'summit', label: 'Talks & Summits' },
  { key: 'pronite', label: 'Pronite' },
  { key: 'exhibition', label: 'Exhibitions' },
];

export default function Schedule() {
  const { c } = useTheme();
  const { slots, now } = useLiveSlots();
  const starred = usePrefs((s) => s.starred);
  const registrations = useSession((s) => s.registrations);
  const [day, setDay] = useState<number>(festDayOf(now) ?? 1);
  const [filter, setFilter] = useState('all');

  const registeredEventIds = useMemo(
    () => new Set(registrations.map((r) => r.eventId.split(':').slice(0, 2).join(':'))),
    [registrations],
  );
  const isMine = (s: (typeof slots)[number]) => starred.includes(s.id) || (!!s.eventId && registeredEventIds.has(s.eventId));

  const mineIds = useMemo(() => new Set(slots.filter(isMine).map((s) => s.id)), [slots, starred, registeredEventIds]); // eslint-disable-line react-hooks/exhaustive-deps
  const clashes = useMemo(() => findClashes(slots, mineIds).filter(([a]) => a.day === day), [slots, mineIds, day]);

  const visible = slots.filter(
    (s) =>
      s.day === day &&
      (filter === 'all' ||
        (filter === 'mine' ? mineIds.has(s.id) : filter === 'summit' ? s.kind === 'summit' || s.kind === 'talk' : s.kind === filter)),
  );

  return (
    <Screen>
      <T v="h1">Schedule</T>
      <EmergencyBanner />

      <Row gap={space.sm}>
        {FEST_DAYS.map((d, i) => {
          const active = day === i + 1;
          return (
            <Card
              key={d}
              onPress={() => setDay(i + 1)}
              style={{ flex: 1, alignItems: 'center', paddingVertical: space.md, backgroundColor: active ? c.accent : c.surface, gap: 0 }}>
              <T v="label" color={active ? '#fff' : c.textMute}>{`Day ${i + 1}`}</T>
              <T v="h2" color={active ? '#fff' : c.text}>
                {Number(d.slice(8))}
              </T>
            </Card>
          );
        })}
      </Row>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {FILTERS.map((f) => (
          <Chip key={f.key} label={f.label} icon={f.icon} active={filter === f.key} onPress={() => setFilter(f.key)} />
        ))}
      </ScrollView>

      {clashes.length > 0 && (
        <Card accent={c.danger} style={{ backgroundColor: c.danger + '14' }}>
          <Row gap={6}>
            <Icon name="warning" size={18} color={c.danger} />
            <T v="title" color={c.danger}>
              {clashes.length === 1 ? 'Clash in your timeline' : `${clashes.length} clashes in your timeline`}
            </T>
          </Row>
          {clashes.map(([a, b]) => (
            <T key={a.id + b.id} v="caption" dim>
              {a.title} ({istTime(a.startMs)}) overlaps {b.title} ({istTime(b.startMs)})
            </T>
          ))}
        </Card>
      )}

      {visible.length === 0 ? (
        <Empty
          icon={filter === 'mine' ? 'star-outline' : 'calendar-outline'}
          title={filter === 'mine' ? 'Nothing starred for this day' : 'Nothing here yet'}
          body={filter === 'mine' ? 'Tap ☆ on any event to add it to your timeline.' : 'Try another day or filter.'}
        />
      ) : (
        <View style={{ gap: space.md }}>
          {visible.map((s, i) => {
            const prev = visible[i - 1];
            const showNow = day === festDayOf(now) && s.startMs > now && (!prev || prev.startMs <= now);
            return (
              <View key={s.id} style={{ gap: space.md }}>
                {showNow && <NowLine time={istTime(now)} />}
                <SlotRow slot={s} now={now} mine={!!s.eventId && registeredEventIds.has(s.eventId)} />
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

function NowLine({ time }: { time: string }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`Now, ${time}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.danger }} />
      <T v="label" color={c.danger}>
        Now · {time}
      </T>
      <View style={{ flex: 1, height: 1.5, backgroundColor: c.danger }} />
    </View>
  );
}
