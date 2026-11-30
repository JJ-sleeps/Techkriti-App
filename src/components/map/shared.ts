import type { IconName } from '@/components/ui';
import type { Palette } from '@/theme';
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

export const LAYERS: { key: 'venue' | 'eatery' | 'essential'; label: string; icon: IconName; types: PoiType[] }[] = [
  { key: 'venue', label: 'Venues', icon: 'flag-outline', types: ['venue'] },
  { key: 'eatery', label: 'Food', icon: 'restaurant-outline', types: ['eatery'] },
  {
    key: 'essential',
    label: 'Essentials',
    icon: 'medical-outline',
    types: ['medical', 'atm', 'washroom', 'water', 'helpdesk', 'parking', 'gate', 'hall', 'shuttle'],
  },
];

export const POI_ICON: Record<PoiType, IconName> = {
  venue: 'flag-outline',
  eatery: 'restaurant-outline',
  atm: 'card-outline',
  medical: 'medical-outline',
  washroom: 'man-outline',
  water: 'water-outline',
  helpdesk: 'information-circle-outline',
  parking: 'car-outline',
  gate: 'enter-outline',
  hall: 'bed-outline',
  shuttle: 'bus-outline',
};

/** The one place colour is functional (docs/DESIGN.md): venue = text, food = signal, medical = red, rest = grey. */
export function poiColor(t: PoiType, c: Palette) {
  if (t === 'venue') return c.text;
  if (t === 'eatery') return c.signal;
  if (t === 'medical') return c.danger;
  return c.textMute;
}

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

export const shortLabel = (p: Poi) => p.aliases?.[0] ?? p.name.split(' (')[0];

export const directionsUrl = (p: Poi) =>
  `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=walking`;
