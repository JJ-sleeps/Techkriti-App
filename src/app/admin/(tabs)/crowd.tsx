import { Pressable, View } from 'react-native';

import { AdminHeader } from '@/components/AdminHeader';
import { Card, haptic, Row, Screen, T } from '@/components/ui';
import { pois } from '@/data';
import { backend } from '@/services/backend';
import { useSession } from '@/store/session';
import { radius, space, useTheme } from '@/theme';
import type { Crowd } from '@/types';

const LEVELS: { key: Crowd; label: string; tone: 'success' | 'warning' | 'danger' }[] = [
  { key: 'green', label: 'Free', tone: 'success' },
  { key: 'yellow', label: 'Busy', tone: 'warning' },
  { key: 'red', label: 'Packed', tone: 'danger' },
];

/** One tap per eatery. Volunteers can do this too (rules allow only crowd fields). */
export default function AdminCrowd() {
  const { c } = useTheme();
  const crowd = useSession((s) => s.crowd);
  const eateries = pois.filter((p) => p.type === 'eatery');

  return (
    <Screen>
      <AdminHeader title="Food crowd" />
      <T v="caption" dim>
        Tap the current queue level. Participants see it on the map instantly.
      </T>
      {eateries.map((p) => (
        <Card key={p.id}>
          <T v="title">{p.name}</T>
          <Row gap={space.sm}>
            {LEVELS.map((l) => {
              const active = crowd[p.id] === l.key;
              const col = c[l.tone];
              return (
                <Pressable
                  key={l.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    haptic();
                    void backend.setCrowd(p.id, l.key);
                  }}
                  style={{ flex: 1 }}>
                  <View
                    style={{
                      minHeight: 52,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderWidth: 2,
                      borderColor: col,
                      backgroundColor: active ? col : 'transparent',
                    }}>
                    <T v="title" color={active ? '#fff' : col}>
                      {l.label}
                    </T>
                  </View>
                </Pressable>
              );
            })}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
