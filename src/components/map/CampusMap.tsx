// Native map: Google Maps (Android) / Apple Maps (iOS) with a dark style + our POI layer.
// Android needs `android.config.googleMaps.apiKey` in app.json (see README).

import { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { campusCenter } from '@/data';
import { useTheme } from '@/theme';
import type { Poi } from '@/types';
import { poiColor, type CampusMapProps } from './shared';

const darkStyle = [
  { elementType: 'geometry', stylers: [{ color: '#13131b' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8a8aa0' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0a0a0f' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#24243a' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', stylers: [{ color: '#0b1a2a' }] },
  { featureType: 'landscape.natural', stylers: [{ color: '#111a16' }] },
];

export function CampusMap({ pois, selected, onSelect }: CampusMapProps) {
  const { dark } = useTheme();
  const ref = useRef<MapView>(null);

  useEffect(() => {
    if (selected) ref.current?.animateToRegion({ latitude: selected.lat, longitude: selected.lng, latitudeDelta: 0.004, longitudeDelta: 0.004 }, 400);
  }, [selected]);

  return (
    <MapView
      ref={ref}
      style={StyleSheet.absoluteFill}
      initialRegion={{ latitude: campusCenter.lat, longitude: campusCenter.lng, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
      customMapStyle={dark ? darkStyle : []}
      userInterfaceStyle={dark ? 'dark' : 'light'}
      showsUserLocation
      showsPointsOfInterests={false}
      toolbarEnabled={false}>
      {pois.map((p: Poi) => (
        <Marker
          key={p.id}
          coordinate={{ latitude: p.lat, longitude: p.lng }}
          title={p.name}
          pinColor={poiColor(p.type)}
          onPress={() => onSelect(p)}
        />
      ))}
    </MapView>
  );
}
