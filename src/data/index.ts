// Bundled data (works offline from first launch). Later: refresh from
// techkriti.org/app/*.json and Firestore `catalog/_all`, `schedule/_all`.

import { useMemo } from 'react';

import { useNow } from '@/lib/clock';
import { applyLive, type LiveSlot } from '@/lib/schedule';
import { useSession } from '@/store/session';
import type { CatalogItem, Poi, ScheduleSlot } from '@/types';
import catalogJson from './catalog.json';
import poisJson from './pois.json';
import scheduleJson from './schedule.json';

export const catalog = catalogJson.items as CatalogItem[];
export const pois = poisJson.items as Poi[];
export const campusCenter = poisJson.center;
export const slots = scheduleJson.items as ScheduleSlot[];

export const catalogById = new Map(catalog.map((c) => [c.id, c]));
export const poiById = new Map(pois.map((p) => [p.id, p]));

/** Catalog item for an eventId, also resolving class ids like `competition:robowars:15kg`. */
export function catalogFor(eventId?: string) {
  if (!eventId) return undefined;
  return catalogById.get(eventId) ?? catalogById.get(eventId.split(':').slice(0, 2).join(':'));
}

export const venueName = (id: string) => poiById.get(id)?.name ?? id;

/** Schedule with live admin overrides and clock-derived status, re-evaluated every 30 s. */
export function useLiveSlots(): { slots: LiveSlot[]; now: number } {
  const live = useSession((s) => s.live);
  const t = useNow();
  return useMemo(() => ({ slots: applyLive(slots, live, t), now: t }), [live, t]);
}
