import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';

import { Badge, Card, Chip, Empty, Icon, Row, Screen, T } from '@/components/ui';
import { catalog } from '@/data';
import { useSession } from '@/store/session';
import { categoryColor, font, radius, space, useTheme } from '@/theme';

export default function Competitions() {
  const { c } = useTheme();
  const [cat, setCat] = useState('All');
  const [q, setQ] = useState('');
  const registrations = useSession((s) => s.registrations);
  const registered = useMemo(
    () => new Set(registrations.map((r) => r.eventId.split(':').slice(0, 2).join(':'))),
    [registrations],
  );
  const categories = useMemo(() => ['All', ...new Set(catalog.map((i) => i.category))], []);

  const items = catalog.filter(
    (i) =>
      (cat === 'All' || i.category === cat) &&
      (!q || `${i.name} ${i.category} ${i.line}`.toLowerCase().includes(q.toLowerCase())),
  );

  return (
    <Screen>
      <T v="h1">Compete</T>
      <Row style={{ backgroundColor: c.surface, borderRadius: radius.md, paddingHorizontal: space.md, borderWidth: 1, borderColor: c.border }}>
        <Icon name="search" size={18} color={c.textMute} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search competitions"
          placeholderTextColor={c.textMute}
          style={{ flex: 1, color: c.text, fontFamily: font.body, fontSize: 15, minHeight: 46 }}
        />
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {categories.map((k) => (
          <Chip key={k} label={k} active={cat === k} color={categoryColor[k]} onPress={() => setCat(k)} />
        ))}
      </ScrollView>

      {items.length === 0 && <Empty icon="search" title="No matches" body="Try a different search or category." />}

      <View style={{ gap: space.md }}>
        {items.map((i) => {
          const accent = categoryColor[i.category] ?? c.accent;
          return (
            <Card key={i.id} onPress={() => router.push({ pathname: '/competition/[id]', params: { id: i.id } })}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Badge label={i.category} color={accent} />
                {registered.has(i.id) ? (
                  <Badge label="Registered" color={c.success} icon="checkmark-circle" />
                ) : !i.open ? (
                  <Badge label="Closed" color={c.textMute} />
                ) : null}
              </Row>
              <T v="h2">{i.name}</T>
              <T v="caption" dim>
                {i.line}
              </T>
              <Row gap={space.lg}>
                <Row gap={4}>
                  <Icon name="people-outline" size={14} color={c.textMute} />
                  <T v="caption" mute>
                    {i.team.min === i.team.max ? `${i.team.max}` : `${i.team.min}–${i.team.max}`} per team
                  </T>
                </Row>
                {i.prize && (
                  <Row gap={4}>
                    <Icon name="trophy-outline" size={14} color={c.textMute} />
                    <T v="caption" mute>
                      Prize {i.prize}
                    </T>
                  </Row>
                )}
              </Row>
            </Card>
          );
        })}
      </View>
    </Screen>
  );
}
