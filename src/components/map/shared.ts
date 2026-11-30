import type { IconName } from '@/components/ui';
import type { Poi, PoiType } from '@/types';

export type CampusMapProps = { pois: Poi[]; selected: Poi | null; onSelect: (p: Poi) => void };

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
