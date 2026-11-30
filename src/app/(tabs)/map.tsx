import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CampusMap } from '@/components/map/CampusMap';
import { directionsUrl, LAYERS, POI_ICON } from '@/components/map/shared';
import { StatusBadge } from '@/components/SlotRow';
import { Badge, Button, Glass, Icon, Row, T } from '@/components/ui';
import { poiById, pois, useLiveSlots } from '@/data';
import { istTime } from '@/lib/clock';
import { useSession } from '@/store/session';
import { font, radius, space, useTheme } from '@/theme';
import type { Crowd, Poi } from '@/types';

export default function MapScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ focus?: string; layer?: string }>();
  const [layers, setLayers] = useState<Set<string>>(new Set(['venue', 'eatery', 'essential']));
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState<Poi | null>(null);
  const [fitKey, setFitKey] = useState(0);

  // Deep-link params (Navigate button, Food tile): apply once per new value, during render.
  const paramKey = `${params.focus ?? ''}|${params.layer ?? ''}`;
  const [appliedKey, setAppliedKey] = useState('|');
  if (paramKey !== appliedKey) {
    setAppliedKey(paramKey);
    if (params.focus) setSelected(poiById.get(params.focus) ?? null);
    if (params.layer) setLayers(new Set([params.layer]));
  }

  const visible = useMemo(() => {
    const types = new Set(LAYERS.filter((l) => layers.has(l.key)).flatMap((l) => l.types));
    const needle = q.trim().toLowerCase();
    return pois.filter(
      (p) =>
        (needle ? [p.name, ...(p.aliases ?? []), ...(p.menu ?? [])].some((s) => s.toLowerCase().includes(needle)) : types.has(p.type)),
    );
  }, [layers, q]);

  const toggle = (k: string) =>
    setLayers((prev) => {
      const n = new Set(prev);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <CampusMap
        pois={visible}
        selected={selected}
        onSelect={setSelected}
        onDeselect={() => setSelected(null)}
        fitKey={fitKey}
        insets={{ top: insets.top + 130, bottom: selected ? SHEET_BOTTOM + 260 : insets.bottom + 110 }}
      />

      <View style={[styles.top, { paddingTop: insets.top + space.sm }]} pointerEvents="box-none">
        <Row>
          <Glass radius={24} style={{ flex: 1 }}>
          <Row style={styles.search}>
            <Icon name="search" size={18} color={c.textDim} />
            <TextInput
              value={q}
              onChangeText={setQ}
              placeholder='Search "L7", "Hall 12", "Chai"'
              placeholderTextColor={c.textDim}
              accessibilityLabel="Search places"
              style={{ flex: 1, minWidth: 0, color: c.text, fontFamily: font.body, fontSize: 15, minHeight: 46 }}
            />
            {q !== '' && (
              <Pressable onPress={() => setQ('')} hitSlop={10} accessibilityLabel="Clear search">
                <Icon name="close-circle" size={18} color={c.textMute} />
              </Pressable>
            )}
          </Row>
          </Glass>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show whole campus"
            onPress={() => {
              setSelected(null);
              setFitKey((k) => k + 1);
            }}>
            {({ pressed }) => (
              <Glass radius={24} interactive style={[styles.round, pressed && { opacity: 0.7 }]}>
                <Icon name="scan-outline" size={20} color={c.text} />
              </Glass>
            )}
          </Pressable>
        </Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {LAYERS.map((l) => {
            const on = layers.has(l.key);
            return (
              <Pressable key={l.key} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => toggle(l.key)}>
                <Glass radius={18} strong={on} style={styles.glassChip}>
                  <Icon name={l.icon} size={14} color={on ? c.text : c.textDim} />
                  <T v="caption" color={on ? c.text : c.textDim} style={{ fontFamily: font.bodyMed }}>
                    {l.label}
                  </T>
                </Glass>
              </Pressable>
            );
          })}
        </ScrollView>
        {q.trim() !== '' && (
          <Glass radius={20} style={{ maxHeight: 260, padding: space.sm }}>
            <ScrollView>
              {visible.length === 0 && (
                <T v="caption" dim style={{ padding: space.sm }}>
                  No places match “{q}”.
                </T>
              )}
              {visible.map((p) => (
                <Pressable
                  key={p.id}
                  accessibilityRole="button"
                  onPress={() => {
                    setSelected(p);
                    setQ('');
                  }}
                  style={({ pressed }) => [{ borderRadius: radius.sm }, pressed && { backgroundColor: c.surfaceHi }]}>
                  <Row style={{ paddingVertical: space.md, paddingHorizontal: space.sm }}>
                    <Icon name={POI_ICON[p.type]} size={16} color={c.textDim} />
                    <T v="body" style={{ flex: 1 }}>
                      {p.name}
                    </T>
                  </Row>
                </Pressable>
              ))}
            </ScrollView>
          </Glass>
        )}
      </View>

      {selected && (
        <View style={[styles.sheet, { bottom: insets.bottom + SHEET_BOTTOM }]}>
          <PoiSheet poi={selected} onClose={() => setSelected(null)} />
        </View>
      )}
    </View>
  );
}

// Just above the floating glass tab bar (TAB_BAR_HEIGHT 64 + gaps).
const SHEET_BOTTOM = 92;

const CROWD: Record<Crowd, { label: string; key: 'success' | 'warning' | 'danger' }> = {
  green: { label: 'Free', key: 'success' },
  yellow: { label: 'Busy', key: 'warning' },
  red: { label: 'Packed', key: 'danger' },
};

function PoiSheet({ poi, onClose }: { poi: Poi; onClose: () => void }) {
  const { c } = useTheme();
  const crowd = useSession((s) => s.crowd[poi.id]);
  const { slots } = useLiveSlots();
  const here = slots.filter((s) => s.venue === poi.id && s.status !== 'ended' && s.status !== 'cancelled').slice(0, 3);

  return (
    <Glass radius={24} style={{ gap: space.sm, padding: space.lg }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 4 }}>
          <T v="h2">{poi.name}</T>
          <Row gap={6} style={{ flexWrap: 'wrap' }}>
            {poi.timings && <Badge label={poi.timings} color={c.textDim} icon="time-outline" />}
            {poi.price && <Badge label={poi.price} color={c.textDim} />}
            {crowd && <Badge label={CROWD[crowd].label} color={c[CROWD[crowd].key]} icon="people" />}
          </Row>
        </View>
        <T v="title" onPress={onClose} accessibilityLabel="Close" style={{ padding: 6 }}>
          ✕
        </T>
      </Row>
      {poi.note && (
        <T v="caption" dim>
          {poi.note}
        </T>
      )}
      {poi.menu && (
        <T v="caption" dim>
          Try: {poi.menu.join(' · ')}
        </T>
      )}
      {here.map((s) => (
        <Row key={s.id} style={{ justifyContent: 'space-between' }}>
          <T v="caption" style={{ flex: 1 }} numberOfLines={1}>
            {istTime(s.startMs)} · {s.title}
            {s.round ? ` (${s.round})` : ''}
          </T>
          <StatusBadge slot={s} />
        </Row>
      ))}
      {here.length === 0 && poi.type === 'venue' && (
        <T v="caption" mute>
          Nothing scheduled here for the rest of the fest.
        </T>
      )}
      <Button label="Walking directions" icon="navigate" onPress={() => Linking.openURL(directionsUrl(poi))} />
    </Glass>
  );
}

const styles = StyleSheet.create({
  top: { position: 'absolute', left: space.lg, right: space.lg, gap: space.sm },
  search: { paddingHorizontal: space.lg },
  glassChip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36 },
  round: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  sheet: { position: 'absolute', left: space.lg, right: space.lg, maxWidth: 560, alignSelf: 'center' },
});
