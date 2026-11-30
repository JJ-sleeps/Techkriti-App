// Smart "leave now" reminders, scheduled on the device (no server, works offline).
// Re-synced whenever starred events, registrations or live delays change.

import * as Notifications from 'expo-notifications';
import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';

import { useLiveSlots, venueName } from '@/data';
import { now as clockNow } from '@/lib/clock';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { getCachedLocation, walkTo } from './location';

const BUFFER_MIN = 5; // arrive a bit early
const PREFIX = 'tk27-slot-';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export type PlannedReminder = { id: string; at: number; title: string; body: string };

/** Pure planner (unit-testable): which reminders should exist right now. */
export function planReminders(
  slots: ReturnType<typeof useLiveSlots>['slots'],
  mine: Set<string>,
  t: number,
): PlannedReminder[] {
  const from = getCachedLocation();
  return slots
    .filter((s) => mine.has(s.id) && s.status !== 'cancelled' && s.status !== 'ended' && s.startMs > t)
    .map((s) => {
      const walk = walkTo(s.venue, from) ?? 10;
      const at = s.startMs - (walk + BUFFER_MIN) * 60_000;
      return {
        id: PREFIX + s.id,
        at,
        title: `Leave now for ${s.title}`,
        body: `${s.round ? s.round + ' · ' : ''}${venueName(s.venue)} is ~${walk} min away. Starts in ${walk + BUFFER_MIN} min.`,
      };
    })
    .filter((r) => r.at > t)
    .slice(0, 50); // iOS caps pending local notifications at 64
}

export function useReminderSync() {
  const enabled = usePrefs((s) => s.reminders);
  const starred = usePrefs((s) => s.starred);
  const registrations = useSession((s) => s.registrations);
  const { slots } = useLiveSlots();

  const mine = useMemo(() => {
    const ev = new Set(registrations.map((r) => r.eventId.split(':').slice(0, 2).join(':')));
    return new Set(slots.filter((s) => starred.includes(s.id) || (s.eventId && ev.has(s.eventId))).map((s) => s.id));
  }, [slots, starred, registrations]);

  // Key only on things that change the plan (not the 30-s clock tick).
  const key = useMemo(
    () => [...mine].sort().join(',') + '|' + slots.filter((s) => mine.has(s.id)).map((s) => `${s.startMs}${s.venue}${s.status}`).join(','),
    [mine, slots],
  );

  useEffect(() => {
    if (Platform.OS === 'web') return;
    let cancelled = false;
    const handle = setTimeout(async () => {
      try {
        const existing = await Notifications.getAllScheduledNotificationsAsync();
        await Promise.all(
          existing.filter((n) => n.identifier.startsWith(PREFIX)).map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
        );
        if (!enabled || cancelled || mine.size === 0) return;
        const perm = await Notifications.requestPermissionsAsync();
        if (!perm.granted || cancelled) return;
        // Fake clock (QA) shifts "now"; real triggers must use the device clock.
        const skew = clockNow() - Date.now();
        for (const r of planReminders(slots, mine, clockNow())) {
          await Notifications.scheduleNotificationAsync({
            identifier: r.id,
            content: { title: r.title, body: r.body, data: { url: '/schedule' } },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at - skew) },
          });
        }
      } catch {
        // never crash the app over reminders
      }
    }, 1500);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [key, enabled]); // eslint-disable-line react-hooks/exhaustive-deps
}
