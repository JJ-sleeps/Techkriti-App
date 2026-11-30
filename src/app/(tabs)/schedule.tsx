import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { EmergencyBanner } from '@/components/EmergencyBanner';
import { SlotRow } from '@/components/SlotRow';
import { Card, Chip, Empty, haptic, Icon, Row, Screen, ScreenHeader, T } from '@/components/ui';
import { useLiveSlots } from '@/data';
import { FEST_DAYS, festDayOf, istTime } from '@/lib/clock';
import { findClashes } from '@/lib/schedule';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { radius, space, useTheme } from '@/theme';

const styles = StyleSheet.create({
  day: { flex: 1, alignItems: 'center', paddingVertical: space.sm + 2, borderRadius: radius.sm, gap: 1, borderWidth: StyleSheet.hairlineWidth },
});

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'mine', label: 'My Timeline', icon: 'bookmark-outline' as const },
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
      <ScreenHeader eyebrow={`${mineIds.size} in my timeline`} title="Schedule" />
      <EmergencyBanner />

      <Row gap={space.sm}>
        {FEST_DAYS.map((d, i) => {
          const active = day === i + 1;
          const today = festDayOf(now) === i + 1;
          return (
            <Pressable
              key={d}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Day ${i + 1}, ${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`}
              onPress={() => {
                haptic();
                setDay(i + 1);
              }}
              style={[styles.day, { backgroundColor: active ? c.accent : 'transparent', borderColor: active ? c.accent : c.border }]}>
              <DayLabel d={d} i={i} active={active} today={today} />
            </Pressable>
          );
        })}
      </Row>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {FILTERS.map((f) => (
          <Chip key={f.key} label={f.label} icon={f.icon} active={filter === f.key} onPress={() => setFilter(f.key)} />
        ))}
      </ScrollView>

      {clashes.length > 0 && (
        <Card accent={c.danger}>
          <Row gap={6}>
            <Icon name="warning-outline" size={18} color={c.danger} />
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
          icon={filter === 'mine' ? 'bookmark-outline' : 'calendar-clear-outline'}
          title={filter === 'mine' ? 'Nothing saved for this day' : 'Nothing here yet'}
          body={filter === 'mine' ? 'Tap the bookmark on any event to add it to your timeline.' : 'Try another day or filter.'}
        />
      ) : (
        <View style={{ marginTop: -space.md }}>
          {visible.map((s, i) => {
            const prev = visible[i - 1];
            const showNow = day === festDayOf(now) && s.startMs > now && (!prev || prev.startMs <= now);
            return (
              <View key={s.id}>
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

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function DayLabel({ d, i, active, today }: { d: string; i: number; active?: boolean; today?: boolean }) {
  const { c } = useTheme();
  return (
    <>
      <T v="eyebrow" color={active ? c.onAccent : today ? c.signal : c.textMute} style={{ fontSize: 10 }}>
        {today ? 'Today' : `Day ${i + 1}`}
      </T>
      <T v="monoLg" color={active ? c.onAccent : c.text}>
        {d.slice(8)}
      </T>
      <T v="mono" color={active ? c.onAccent : c.textMute} style={{ fontSize: 10 }}>
        {MONTHS[Number(d.slice(5, 7)) - 1].toUpperCase()}
      </T>
    </>
  );
}

function NowLine({ time }: { time: string }) {
  const { c } = useTheme();
  return (
    <View accessible accessibilityLabel={`Now, ${time}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: space.sm }}>
      <T v="eyebrow" color={c.signal}>
        Now {time}
      </T>
      <View style={{ flex: 1, height: 1, backgroundColor: c.signal }} />
    </View>
  );
}
