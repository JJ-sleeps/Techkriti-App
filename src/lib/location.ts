import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

import { campusCenter, poiById } from '@/data';
import { walkMinutes } from './schedule';

type Pt = { lat: number; lng: number };

let cached: Pt | null = null;

/** Last known position, only if the user is on/near campus (else null). Asks permission once. */
export function useMyLocation(enabled = true) {
  const [pos, setPos] = useState<Pt | null>(cached);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') return;
        const p = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        if (!p) return;
        const pt = { lat: p.coords.latitude, lng: p.coords.longitude };
        // Off campus (e.g. at home before the fest): walk times would be meaningless.
        cached = walkMinutes(pt, campusCenter) <= 40 ? pt : null;
        if (alive) setPos(cached);
      } catch {
        // permission dialog dismissed / location off → fall back to help desk origin
      }
    })();
    return () => {
      alive = false;
    };
  }, [enabled]);
  return pos;
}

/** Walk minutes to a venue from the user (or the help desk when unknown). */
export function walkTo(venueId: string, from: Pt | null) {
  const venue = poiById.get(venueId);
  const origin = from ?? poiById.get('help-main');
  if (!venue || !origin) return null;
  return walkMinutes(origin, venue);
}

export const getCachedLocation = () => cached;
