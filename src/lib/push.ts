// Registers this device for FCM topic pushes: everyone, each fest day, and each
// event the user is registered for (so a delay only notifies affected people).

import * as Notifications from 'expo-notifications';
import { useEffect, useMemo } from 'react';
import { Platform } from 'react-native';

import { backend } from '@/services/backend';
import { useSession } from '@/store/session';

/** FCM topic names; must match functions/app.js and the admin Announce screen. */
export function topicsFor(eventIds: string[]) {
  const events = [...new Set(eventIds.map((id) => id.split(':')[1]).filter(Boolean))].map((k) => `event_${k}`);
  return ['all', 'day1', 'day2', 'day3', 'day4', ...events].sort();
}

export function usePushRegistration() {
  const uid = useSession((s) => s.user?.uid ?? null);
  const registrations = useSession((s) => s.registrations);
  const topics = useMemo(() => topicsFor(registrations.map((r) => r.eventId)), [registrations]);
  const key = `${uid}|${topics.join(',')}`;

  useEffect(() => {
    if (Platform.OS === 'web' || backend.kind === 'demo') return;
    let cancelled = false;
    (async () => {
      try {
        const perm = await Notifications.requestPermissionsAsync();
        if (!perm.granted || cancelled) return;
        // Raw FCM token (not an Expo push token): our functions send via FCM directly.
        const { data: token } = await Notifications.getDevicePushTokenAsync();
        if (!cancelled && typeof token === 'string') await backend.savePushToken(token, topics, uid);
      } catch {
        // retried next launch / registration change
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}
