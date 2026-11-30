// Web: real tile map (Leaflet + OpenStreetMap / CARTO tiles). Pan, zoom, tap markers.
// The shipped app is native; this keeps the web preview and any web build honest.

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { campusCenter } from '@/data';
import { useTheme } from '@/theme';
import './map.web.css';
import { fitTargets, poiColor, shortLabel, type CampusMapProps } from './shared';

// OSM standard tiles (no key). Dark mode = CSS filter on the tile pane (map.web.css).
// For heavy production web traffic, switch to a keyed provider or self-hosted tiles (OSM tile policy).
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const ATTRIBUTION = '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function CampusMap({ pois, selected, onSelect, onDeselect, fitKey, insets = { top: 150, bottom: 120 } }: CampusMapProps) {
  const { c, dark } = useTheme();
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef<L.LayerGroup | null>(null);
  const cb = useRef({ onSelect, onDeselect });
  useEffect(() => {
    cb.current = { onSelect, onDeselect };
  }, [onSelect, onDeselect]);

  // Create the map once.
  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, maxZoom: 19, minZoom: 13 }).setView(
      [campusCenter.lat, campusCenter.lng],
      16,
    );
    L.control.zoom({ position: 'topright' }).addTo(m);
    // Tiles live and die with this map instance (StrictMode mounts effects twice in dev).
    L.tileLayer(TILE_URL, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(m);
    m.on('click', () => cb.current.onDeselect?.());
    markers.current = L.layerGroup().addTo(m);
    map.current = m;
    // RN-web lays out after mount; make Leaflet re-measure.
    const t = setTimeout(() => m.invalidateSize(), 50);
    return () => {
      clearTimeout(t);
      m.remove();
      map.current = null;
      markers.current = null;
    };
  }, []);

  // Markers.
  useEffect(() => {
    const group = markers.current;
    if (!group) return;
    group.clearLayers();
    // Venues drawn last so they sit on top of nearby washrooms / help desks.
    const ordered = [...pois].sort((a, b) => Number(a.type === 'venue') - Number(b.type === 'venue'));
    for (const p of ordered) {
      const active = selected?.id === p.id;
      const mk = L.circleMarker([p.lat, p.lng], {
        radius: active ? 11 : p.type === 'venue' ? 8 : 6,
        color: active ? c.text : c.bg,
        weight: 2,
        fillColor: poiColor(p.type, c),
        fillOpacity: 1,
        bubblingMouseEvents: false,
      });
      mk.bindTooltip(shortLabel(p), {
        permanent: p.type === 'venue' || active,
        direction: 'right',
        offset: [8, 0],
        className: 'tk-label',
      });
      mk.on('click', () => cb.current.onSelect(p));
      group.addLayer(mk);
    }
  }, [pois, selected, c]);

  // Fit all visible POIs (initial + recenter button + layer changes).
  useEffect(() => {
    const m = map.current;
    if (!m || pois.length === 0 || selected) return;
    m.invalidateSize();
    m.fitBounds(L.latLngBounds(fitTargets(pois, campusCenter).map((p) => [p.lat, p.lng] as [number, number])), {
      paddingTopLeft: [30, insets.top],
      paddingBottomRight: [30, insets.bottom],
      maxZoom: 17,
      // Jump, don't animate: throttled/background tabs can leave Leaflet frozen mid-zoom.
      animate: false,
    });
  }, [fitKey, pois]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fly to the selected POI, keeping it above the bottom sheet.
  useEffect(() => {
    const m = map.current;
    if (!m || !selected) return;
    const zoom = Math.max(m.getZoom(), 17);
    // Centre the pin in the visible gap between the top overlay and the bottom sheet.
    const pt = m.project([selected.lat, selected.lng], zoom).add([0, (insets.bottom - insets.top) / 2]);
    m.setView(m.unproject(pt, zoom), zoom, { animate: false });
  }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={StyleSheet.absoluteFill}>
      <div ref={el} className={`tk-map ${dark ? '' : 'tk-light'}`} />
    </View>
  );
}
