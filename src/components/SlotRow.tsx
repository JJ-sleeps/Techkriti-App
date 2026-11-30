import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { haptic, Icon, Row, StatusPill, T } from '@/components/ui';
import { catalogFor, venueName } from '@/data';
import { istTime, relative } from '@/lib/clock';
import { statusMeta, type LiveSlot } from '@/lib/schedule';
import { usePrefs } from '@/store/prefs';
import { space, useTheme, type Palette } from '@/theme';

/** Colour only for states that need attention. */
export function toneColor(c: Palette, tone: (typeof statusMeta)[keyof typeof statusMeta]['tone']) {
  return { success: c.signal, warning: c.signal, danger: c.danger, mute: c.textMute, accent: c.textDim }[tone];
}

/** Short, scannable status: LIVE / +20M LATE / MOVED / ENDED. */
export function statusLabel(slot: LiveSlot) {
  if (slot.status === 'live') return 'Live';
  if (slot.status === 'delayed') return slot.delayMin ? `+${slot.delayMin} min late` : 'Delayed';
  if (slot.status === 'venue_changed') return 'Venue moved';
  return statusMeta[slot.status].label;
}

export function StatusBadge({ slot }: { slot: LiveSlot }) {
  const { c } = useTheme();
  return <StatusPill label={statusLabel(slot)} color={toneColor(c, statusMeta[slot.status].tone)} />;
}

/** One schedule line: time column, title + venue, star. Hairline divider below. */
export function SlotRow({ slot, now, mine }: { slot: LiveSlot; now: number; mine?: boolean }) {
  const { c } = useTheme();
  const starred = usePrefs((s) => s.starred.includes(slot.id));
  const toggleStar = usePrefs((s) => s.toggleStar);
  const item = catalogFor(slot.eventId);
  const ended = slot.status === 'ended' || slot.status === 'cancelled';
  const live = slot.status === 'live';
  const changed = slot.status === 'delayed' || slot.status === 'venue_changed' || slot.status === 'cancelled';

  return (
    <Pressable
      disabled={!item}
      onPress={() => {
        if (!item) return;
        haptic();
        router.push({ pathname: '/competition/[id]', params: { id: item.id } });
      }}
      style={({ pressed }) => [styles.row, { borderBottomColor: c.border }, pressed && { backgroundColor: c.surface }, ended && { opacity: 0.45 }]}>
      <View style={styles.time}>
        <T v="monoLg" color={live ? c.signal : c.text}>
          {istTime(slot.startMs)}
        </T>
        <T v="mono" mute style={{ fontSize: 11 }}>
          {istTime(slot.endMs)}
        </T>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <T v="title" numberOfLines={2}>
          {slot.title}
          {slot.round ? <T v="body" dim>{` — ${slot.round}`}</T> : null}
        </T>
        <T v="caption" color={slot.status === 'venue_changed' ? c.signal : c.textDim} numberOfLines={1}>
          {venueName(slot.venue)}
        </T>
        <Row gap={space.md} style={{ flexWrap: 'wrap', marginTop: 2 }}>
          {live || changed || ended ? (
            <StatusBadge slot={slot} />
          ) : (
            <T v="mono" mute style={{ fontSize: 11 }}>
              {relative(slot.startMs, now)}
            </T>
          )}
          {mine && (
            <T v="mono" dim style={{ fontSize: 11 }}>
              ✓ REGISTERED
            </T>
          )}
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
        <Icon name={starred ? 'bookmark' : 'bookmark-outline'} size={20} color={starred ? c.text : c.textMute} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: space.md,
    paddingVertical: space.md + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  time: { width: 56, paddingTop: 1 },
  star: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', marginTop: -8 },
});
