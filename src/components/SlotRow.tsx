import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, Card, haptic, Icon, Row, T } from '@/components/ui';
import { catalogFor, venueName } from '@/data';
import { istTime, relative } from '@/lib/clock';
import { statusMeta, type LiveSlot } from '@/lib/schedule';
import { usePrefs } from '@/store/prefs';
import { categoryColor, font, space, useTheme, type Palette } from '@/theme';

export function toneColor(c: Palette, tone: (typeof statusMeta)[keyof typeof statusMeta]['tone']) {
  return { success: c.success, warning: c.warning, danger: c.danger, mute: c.textMute, accent: c.accent }[tone];
}

export function StatusBadge({ slot }: { slot: LiveSlot }) {
  const { c } = useTheme();
  const m = statusMeta[slot.status];
  const label =
    slot.status === 'delayed' && slot.delayMin ? `Delayed ${slot.delayMin}m` : slot.status === 'live' ? '● Live' : m.label;
  return <Badge label={label} color={toneColor(c, m.tone)} />;
}

export function SlotRow({ slot, now, mine }: { slot: LiveSlot; now: number; mine?: boolean }) {
  const { c } = useTheme();
  const starred = usePrefs((s) => s.starred.includes(slot.id));
  const toggleStar = usePrefs((s) => s.toggleStar);
  const item = catalogFor(slot.eventId);
  const accent = (item && categoryColor[item.category]) || c.accent;
  const ended = slot.status === 'ended' || slot.status === 'cancelled';

  return (
    <Card
      onPress={item ? () => router.push({ pathname: '/competition/[id]', params: { id: item.id } }) : undefined}
      style={[styles.card, ended && { opacity: 0.5 }]}>
      <View style={[styles.rail, { backgroundColor: accent }]} />
      <View style={styles.time}>
        <T v="title" style={{ fontFamily: font.display }}>
          {istTime(slot.startMs)}
        </T>
        <T v="caption" mute>
          {istTime(slot.endMs)}
        </T>
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Row gap={6} style={{ flexWrap: 'wrap' }}>
          <StatusBadge slot={slot} />
          {mine && <Badge label="Registered" color={c.accent} icon="checkmark-circle" />}
        </Row>
        <T v="title" numberOfLines={2}>
          {slot.title}
          {slot.round ? <T v="body" dim>{`  ·  ${slot.round}`}</T> : null}
        </T>
        <Row gap={4}>
          <Icon name="location-outline" size={13} color={slot.status === 'venue_changed' ? c.warning : c.textDim} />
          <T v="caption" color={slot.status === 'venue_changed' ? c.warning : c.textDim} numberOfLines={1}>
            {venueName(slot.venue)}
            {slot.status !== 'live' && !ended ? `  ·  ${relative(slot.startMs, now)}` : ''}
          </T>
        </Row>
      </View>
      <Pressable
        hitSlop={12}
        accessibilityRole="button"
        accessibilityLabel={starred ? 'Remove from My Timeline' : 'Add to My Timeline'}
        onPress={() => {
          haptic();
          toggleStar(slot.id);
        }}
        style={styles.star}>
        <Icon name={starred ? 'star' : 'star-outline'} size={22} color={starred ? c.warning : c.textMute} />
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg + 4, overflow: 'hidden' },
  rail: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  time: { width: 52 },
  star: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
