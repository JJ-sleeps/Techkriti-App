import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Chip, Empty, haptic, Icon, Row, Screen, ScreenHeader, T } from '@/components/ui';
import { catalog } from '@/data';
import { useSession } from '@/store/session';
import { font, radius, space, useTheme } from '@/theme';

export default function Competitions() {
  const { c } = useTheme();
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const registrations = useSession((s) => s.registrations);
  const registered = useMemo(() => new Set(registrations.map((r) => r.eventId.split(':').slice(0, 2).join(':'))), [registrations]);
  const categories = useMemo(() => ['All', ...new Set(catalog.map((i) => i.category))], []);

  const items = catalog.filter(
    (i) => (cat === 'All' || i.category === cat) && (!q || `${i.name} ${i.category} ${i.line}`.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <Screen>
      <ScreenHeader eyebrow={`${catalog.length} events — ${registered.size} registered`} title="Compete" />

      <View style={{ gap: space.md }}>
        <Row style={[styles.search, { borderColor: c.border }]}>
          <Icon name="search-outline" size={17} color={c.textMute} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search competitions"
            placeholderTextColor={c.textMute}
            accessibilityLabel="Search competitions"
            style={{ flex: 1, minWidth: 0, color: c.text, fontFamily: font.body, fontSize: 15, minHeight: 44 }}
          />
        </Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
          {categories.map((k) => (
            <Chip key={k} label={k} active={cat === k} onPress={() => setCat(k)} />
          ))}
        </ScrollView>
      </View>

      {items.length === 0 ? (
        <Empty icon="search-outline" title="No matches" body="Try a different search or category." />
      ) : (
        <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }}>
          {items.map((i, idx) => {
            const team = i.team.max === 1 ? 'Solo' : i.team.min === i.team.max ? `Teams of ${i.team.max}` : `Teams of ${i.team.min}–${i.team.max}`;
            const state = registered.has(i.id) ? 'Registered' : !i.open ? 'Closed' : null;
            return (
              <Pressable
                key={i.id}
                accessibilityRole="button"
                onPress={() => {
                  haptic();
                  router.push({ pathname: '/competition/[id]', params: { id: i.id } });
                }}
                style={({ pressed }) => [styles.row, { borderBottomColor: c.border }, pressed && { backgroundColor: c.surface }]}>
                <T v="mono" mute style={styles.index}>
                  {String(idx + 1).padStart(2, '0')}
                </T>
                <View style={{ flex: 1, gap: 3 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T v="h2" style={{ flex: 1 }} numberOfLines={1}>
                      {i.name}
                    </T>
                    {state && (
                      <T v="label" color={state === 'Registered' ? c.success : c.textMute}>
                        {state}
                      </T>
                    )}
                  </Row>
                  <T v="caption" dim numberOfLines={2}>
                    {i.line}
                  </T>
                  <T v="mono" mute style={{ fontSize: 11, marginTop: 2 }}>
                    {i.category.toUpperCase()} · {team.toUpperCase()}
                    {i.prize ? ` · PRIZE ${i.prize}` : ''}
                  </T>
                </View>
                <Icon name="chevron-forward" size={16} color={c.textMute} />
              </Pressable>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { borderRadius: radius.sm, paddingHorizontal: space.md, borderWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.lg, borderBottomWidth: StyleSheet.hairlineWidth },
  index: { width: 22, alignSelf: 'flex-start', paddingTop: 5 },
});
