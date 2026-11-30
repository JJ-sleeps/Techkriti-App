// Fallback when no map tiles are available (Android build without a Maps key): schematic plot.
// Projects POI lat/lng into the box so relative positions are right.

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { useTheme } from '@/theme';
import { poiColor, type CampusMapProps } from './shared';

export function SchematicMap({ pois, selected, onSelect }: CampusMapProps) {
  const { c } = useTheme();
  const [size, setSize] = useState({ w: 360, h: 600 });
  const lats = pois.map((p) => p.lat);
  const lngs = pois.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const padX = 32;
  const top = 160; // leave room for the search bar + chips
  const bottom = 130; // and for the tab bar
  const sx = (lng: number) => padX + ((lng - minLng) / (maxLng - minLng || 1)) * (size.w - 2 * padX);
  const sy = (lat: number) => top + (1 - (lat - minLat) / (maxLat - minLat || 1)) * (size.h - top - bottom);

  return (
    <View
      style={[StyleSheet.absoluteFill, { backgroundColor: c.surface }]}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: bottom - 24 }}>
        <T v="caption" mute center style={{ fontSize: 11 }}>
          Schematic view (map tiles unavailable). Use “Walking directions” for navigation.
        </T>
      </View>
      {pois.map((p) => {
        const active = selected?.id === p.id;
        const r = active ? 11 : 7;
        return (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={p.name}
            onPress={() => onSelect(p)}
            hitSlop={10}
            style={{ position: 'absolute', left: sx(p.lng) - r, top: sy(p.lat) - r, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View
              style={{
                width: r * 2,
                height: r * 2,
                borderRadius: r,
                backgroundColor: poiColor(p.type, c),
                borderWidth: 2,
                borderColor: active ? c.text : c.bg,
              }}
            />
            {(active || p.type === 'venue') && (
              <T v="caption" dim style={{ fontSize: 11 }}>
                {p.aliases?.[0] ?? p.name.split(' (')[0]}
              </T>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
