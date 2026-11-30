import type { ScheduleSlot, SlotLive, SlotStatus } from '@/types';

/** A slot with admin live overrides applied (delay shifts times, venue change swaps venue). */
export type LiveSlot = ScheduleSlot & {
  startMs: number;
  endMs: number;
  status: SlotStatus;
  delayMin: number;
  venue: string; // effective venue id
};

export function applyLive(slots: ScheduleSlot[], live: Record<string, SlotLive>, t: number): LiveSlot[] {
  return slots
    .map((s) => {
      const l = live[s.id];
      const delayMin = l?.delayMin ?? 0;
      const startMs = Date.parse(s.start) + delayMin * 60_000;
      const endMs = Date.parse(s.end) + delayMin * 60_000;
      // Admin-set status wins; otherwise derive from the clock.
      let status: SlotStatus = l?.status ?? 'on_time';
      if (status === 'on_time' || status === 'delayed') {
        if (t >= endMs) status = 'ended';
        else if (t >= startMs) status = 'live';
      }
      return { ...s, startMs, endMs, status, delayMin, venue: l?.newVenueId ?? s.venueId };
    })
    .sort((a, b) => a.startMs - b.startMs);
}

/** Pairs of overlapping slots among `ids` (cancelled ones ignored). */
export function findClashes(slots: LiveSlot[], ids: Set<string>): [LiveSlot, LiveSlot][] {
  const mine = slots.filter((s) => ids.has(s.id) && s.status !== 'cancelled');
  const out: [LiveSlot, LiveSlot][] = [];
  for (let i = 0; i < mine.length; i++)
    for (let j = i + 1; j < mine.length; j++) {
      const a = mine[i];
      const b = mine[j];
      if (a.startMs < b.endMs && b.startMs < a.endMs) out.push([a, b]);
    }
  return out;
}

export const statusMeta: Record<SlotStatus, { label: string; tone: 'success' | 'warning' | 'danger' | 'mute' | 'accent' }> = {
  on_time: { label: 'On time', tone: 'mute' },
  delayed: { label: 'Delayed', tone: 'warning' },
  venue_changed: { label: 'Venue changed', tone: 'warning' },
  live: { label: 'Live', tone: 'success' },
  ended: { label: 'Ended', tone: 'mute' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

/** Walking time estimate between two coords (~4.5 km/h, ×1.3 for campus paths). */
export function walkMinutes(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371e3;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  const meters = 2 * R * Math.asin(Math.sqrt(h)) * 1.3;
  return Math.max(1, Math.round(meters / 75));
}
