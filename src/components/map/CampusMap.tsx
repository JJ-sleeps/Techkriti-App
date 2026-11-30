// Native map: Google Maps (Android) / Apple Maps (iOS) with a dark style + our POI layer.
// Android release/dev builds need GOOGLE_MAPS_ANDROID_KEY at build time (app.config.ts);
// without it Google Maps renders a blank grey map, so we fall back to the schematic plot.

import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useEffect, useRef } from 'react';
import { Platform, StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { campusCenter } from '@/data';
import { useTheme } from '@/theme';
import { SchematicMap } from './SchematicMap';
import { fitTargets, poiColor, shortLabel, type CampusMapProps } from './shared';

const darkStyle = [
  { elementType: 'geometry', stylers: [{ color: '#13131b' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8a8aa0' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0a0a0f' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#24243a' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', stylers: [{ color: '#0b1a2a' }] },
  { featureType: 'landscape.natural', stylers: [{ color: '#111a16' }] },
];

const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const hasAndroidKey = !!Constants.expoConfig?.android?.config?.googleMaps?.apiKey;
// Expo Go ships its own Maps key; our own builds need one.
const canRenderTiles = Platform.OS !== 'android' || isExpoGo || hasAndroidKey;

export function CampusMap(props: CampusMapProps) {
  if (!canRenderTiles) return <SchematicMap {...props} />;
  return <TileMap {...props} />;
}

function TileMap({ pois, selected, onSelect, onDeselect, fitKey, insets = { top: 150, bottom: 120 } }: CampusMapProps) {
  const { c, dark } = useTheme();
  const ref = useRef<MapView>(null);

  useEffect(() => {
    if (selected)
      ref.current?.animateToRegion(
        // nudge south so the pin sits above the bottom sheet
        { latitude: selected.lat - 0.0012, longitude: selected.lng, latitudeDelta: 0.006, longitudeDelta: 0.006 },
        400,
      );
  }, [selected]);

  useEffect(() => {
    if (selected || pois.length === 0) return;
    const t = setTimeout(
      () =>
        ref.current?.fitToCoordinates(
          fitTargets(pois, campusCenter).map((p) => ({ latitude: p.lat, longitude: p.lng })),
          { edgePadding: { top: insets.top + 20, bottom: insets.bottom + 20, left: 40, right: 40 }, animated: true },
        ),
      300,
    );
    return () => clearTimeout(t);
  }, [fitKey, pois]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <MapView
      ref={ref}
      style={StyleSheet.absoluteFill}
      initialRegion={{ latitude: campusCenter.lat, longitude: campusCenter.lng, latitudeDelta: 0.018, longitudeDelta: 0.018 }}
      customMapStyle={dark ? darkStyle : []}
      userInterfaceStyle={dark ? 'dark' : 'light'}
      showsUserLocation
      showsMyLocationButton={false}
      showsPointsOfInterests={false}
      toolbarEnabled={false}
      onPress={(e) => {
        if (e.nativeEvent.action !== 'marker-press') onDeselect?.();
      }}>
      {pois.map((p) => (
        <Marker
          key={p.id}
          identifier={p.id}
          coordinate={{ latitude: p.lat, longitude: p.lng }}
          title={shortLabel(p)}
          pinColor={poiColor(p.type, c)}
          onPress={(e) => {
            e.stopPropagation();
            onSelect(p);
          }}
        />
      ))}
    </MapView>
  );
}
