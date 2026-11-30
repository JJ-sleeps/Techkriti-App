import type { IconName } from '@/components/ui';
import type { Poi, PoiType } from '@/types';

export type CampusMapProps = {
  pois: Poi[];
  selected: Poi | null;
  onSelect: (p: Poi) => void;
  /** Tap on empty map → clear selection */
  onDeselect?: () => void;
  /** Bump to re-fit the map to all visible POIs (recenter button). */
  fitKey?: number;
  /** Space (px) covered by overlays: search bar on top, tab bar / sheet at the bottom. */
  insets?: { top: number; bottom: number };
};

/** POIs to frame when fitting the view: drops far-out ones (Main Gate on NH34, airstrip)
 *  so the core campus fills the phone screen. Falls back to all if that leaves nothing. */
export function fitTargets(pois: Poi[], center: { lat: number; lng: number }, maxMeters = 900) {
  const near = pois.filter((p) => {
    const dLat = (p.lat - center.lat) * 111_000;
    const dLng = (p.lng - center.lng) * 111_000 * Math.cos((center.lat * Math.PI) / 180);
    return Math.hypot(dLat, dLng) <= maxMeters;
  });
  return near.length ? near : pois;
}

export const shortLabel =(p: Poi) => p.aliases?.[0] ?? p.name.split(' (')[0];

export const LAYERS: { key: 'venue' | 'eatery' | 'essential'; label: string; icon: IconName; types: PoiType[] }[] = [
  { key: 'venue', label: 'Venues', icon: 'flag', types: ['venue'] },
  { key: 'eatery', label: 'Food', icon: 'fast-food', types: ['eatery'] },
  {
    key: 'essential',
    label: 'Essentials',
    icon: 'medkit',
    types: ['medical', 'atm', 'washroom', 'water', 'helpdesk', 'parking', 'gate', 'hall', 'shuttle'],
  },
];

export const POI_ICON: Record<PoiType, IconName> = {
  venue: 'flag',
  eatery: 'fast-food',
  atm: 'card',
  medical: 'medkit',
  washroom: 'man',
  water: 'water',
  helpdesk: 'information-circle',
  parking: 'car',
  gate: 'enter',
  hall: 'bed',
  shuttle: 'bus',
};

export function poiColor(t: PoiType) {
  if (t === 'venue') return '#7C5CFF';
  if (t === 'eatery') return '#F5B300';
  if (t === 'medical') return '#FF4D5E';
  return '#00D4FF';
}

export const directionsUrl = (p: Poi) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`;
