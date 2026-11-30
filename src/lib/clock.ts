// Single source of "now" so QA can time-travel into the fest (EXPO_PUBLIC_FAKE_NOW).
// The fake clock keeps ticking from the given instant.

import { useEffect, useState } from 'react';

const fake = process.env.EXPO_PUBLIC_FAKE_NOW;
const offset = fake && !Number.isNaN(Date.parse(fake)) ? Date.parse(fake) - Date.now() : 0;

export const now = () => Date.now() + offset;
export const isFakeClock = offset !== 0;

/** Re-renders every `ms` with the current fest time. */
export function useNow(ms = 30_000) {
  const [t, setT] = useState(now);
  useEffect(() => {
    const id = setInterval(() => setT(now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return t;
}

// Techkriti'27 dates are not announced yet. Placeholder: update when published.
export const FEST_DAYS = ['2027-03-18', '2027-03-19', '2027-03-20', '2027-03-21'] as const;

/** 1..4 if `t` is a fest day (IST), else null. */
export function festDayOf(t: number): 1 | 2 | 3 | 4 | null {
  const ist = new Date(t + 5.5 * 3600_000).toISOString().slice(0, 10);
  const i = FEST_DAYS.indexOf(ist as (typeof FEST_DAYS)[number]);
  return i === -1 ? null : ((i + 1) as 1 | 2 | 3 | 4);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "14:30" in IST regardless of device time zone. */
export function istTime(t: number) {
  const d = new Date(t + 5.5 * 3600_000);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "in 25 min", "in 2h 5m", "now", "ended" */
export function relative(target: number, from: number) {
  const m = Math.round((target - from) / 60_000);
  if (m <= 0) return 'now';
  if (m < 60) return `in ${m} min`;
  const h = Math.floor(m / 60);
  return `in ${h}h${m % 60 ? ` ${m % 60}m` : ''}`;
}
