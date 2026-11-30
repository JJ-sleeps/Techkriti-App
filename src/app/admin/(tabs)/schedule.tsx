import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AdminHeader } from '@/components/AdminHeader';
import { StatusBadge } from '@/components/SlotRow';
import { Card, Chip, Row, Screen, T } from '@/components/ui';
import { pois, useLiveSlots, venueName } from '@/data';
import { festDayOf, istTime } from '@/lib/clock';
import { confirm } from '@/lib/confirm';
import { friendlyError } from '@/lib/registrations';
import type { LiveSlot } from '@/lib/schedule';
import { backend } from '@/services/backend';
import { useSession } from '@/store/session';
import { space, useTheme } from '@/theme';
import type { SlotLive } from '@/types';

const venues = pois.filter((p) => p.type === 'venue');

export default function AdminSchedule() {
  const { slots, now } = useLiveSlots();
  const [day, setDay] = useState<number>(festDayOf(now) ?? 1);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <Screen>
      <AdminHeader title="Schedule" />
      <T v="caption" dim>
        Changes go live instantly and notify that event’s registrants.
      </T>
      <Row gap={space.sm}>
        {[1, 2, 3, 4].map((d) => (
          <Chip key={d} label={`Day ${d}`} active={day === d} onPress={() => setDay(d)} />
        ))}
      </Row>
      {slots
        .filter((s) => s.day === day)
        .map((s) => (
          <SlotEditor key={s.id} slot={s} open={open === s.id} onToggle={() => setOpen(open === s.id ? null : s.id)} />
        ))}
    </Screen>
  );
}

function SlotEditor({ slot, open, onToggle }: { slot: LiveSlot; open: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  const current = useSession((s) => s.live[slot.id]);
  const [error, setError] = useState<string | null>(null);

  async function apply(live: SlotLive | null, what: string) {
    if (!(await confirm(`${slot.title}: ${what}?`, 'Registrants will be notified.', 'Apply'))) return;
    setError(null);
    try {
      const meta = { title: slot.round ? `${slot.title} (${slot.round})` : slot.title, eventKey: slot.eventId?.split(':')[1], day: slot.day };
      await backend.setSlotLive(slot.id, live && { ...meta, ...live });
    } catch (e) {
      setError(friendlyError(e));
    }
  }
  const delay = current?.delayMin ?? 0;

  return (
    <Card onPress={onToggle} accent={current ? c.warning : undefined}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="title" style={{ flex: 1 }} numberOfLines={1}>
          {istTime(slot.startMs)} · {slot.title}
          {slot.round ? ` (${slot.round})` : ''}
        </T>
        <StatusBadge slot={slot} />
      </Row>
      <T v="caption" dim>
        {venueName(slot.venue)}
      </T>
      {open && (
        <View style={{ gap: space.sm, marginTop: space.sm }}>
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            <Chip label="Live now" color={c.success} onPress={() => apply({ ...current, status: 'live' }, 'mark live')} />
            {[10, 20, 30].map((m) => (
              <Chip
                key={m}
                label={`Delay +${m}m`}
                color={c.warning}
                onPress={() => apply({ ...current, status: 'delayed', delayMin: delay + m }, `delay by ${m} min (total ${delay + m})`)}
              />
            ))}
            <Chip label="Ended" onPress={() => apply({ ...current, status: 'ended' }, 'mark ended')} />
            <Chip label="Cancel" color={c.danger} onPress={() => apply({ status: 'cancelled' }, 'cancel')} />
            {current && <Chip label="Reset" onPress={() => apply(null, 'reset to on time')} />}
          </Row>
          <T v="label" mute>
            Move venue
          </T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            {venues
              .filter((v) => v.id !== slot.venue)
              .map((v) => (
                <Chip
                  key={v.id}
                  label={v.aliases?.[0] ?? v.name}
                  onPress={() => apply({ ...current, status: 'venue_changed', newVenueId: v.id }, `move to ${v.name}`)}
                />
              ))}
          </ScrollView>
          {error && (
            <T v="caption" color={c.danger}>
              {error}
            </T>
          )}
        </View>
      )}
    </Card>
  );
}
