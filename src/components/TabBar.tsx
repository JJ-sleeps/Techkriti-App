// Floating liquid-glass tab bar (reference: WhatsApp on iOS 26). A brighter glass "lens"
// springs to the selected tab. Pass sits in the middle: one tap away, never over content.

import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass, haptic, Icon, type IconName } from '@/components/ui';
import { font, useTheme } from '@/theme';

export type TabIcons = Record<string, [IconName, IconName, string]>;

const ICONS: TabIcons = {
  index: ['home-outline', 'home', 'Home'],
  schedule: ['calendar-clear-outline', 'calendar-clear', 'Schedule'],
  competitions: ['trophy-outline', 'trophy', 'Compete'],
  map: ['map-outline', 'map', 'Map'],
  profile: ['person-outline', 'person', 'Me'],
};

export const TAB_BAR_HEIGHT = 64;
/** Distance from the screen bottom to the top of the floating bar (for overlays to clear it). */
export const tabBarClearance = (bottomInset: number) => Math.max(bottomInset, 10) + TAB_BAR_HEIGHT + 12;

export function TabBar(props: BottomTabBarProps) {
  return <PillTabBar {...props} icons={ICONS} showPass />;
}

type Slot = { kind: 'route'; key: string; name: string; routeIndex: number } | { kind: 'pass' };

export function PillTabBar({
  state,
  navigateToTab,
  icons,
  accent,
  showPass,
}: BottomTabBarProps & { icons: TabIcons; accent?: string; showPass?: boolean }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);

  const slots: Slot[] = [];
  state.routes.forEach((r, i) => {
    if (!icons[r.name]) return;
    if (showPass && slots.length === 2) slots.push({ kind: 'pass' });
    slots.push({ kind: 'route', key: r.key, name: r.name, routeIndex: i });
  });

  const slotW = width / Math.max(slots.length, 1);
  const focusedSlot = slots.findIndex((s) => s.kind === 'route' && s.routeIndex === state.index);
  const x = useSharedValue(0);

  useEffect(() => {
    if (slotW > 0 && focusedSlot >= 0) x.value = withSpring(focusedSlot * slotW, { damping: 18, stiffness: 190, mass: 0.8 });
  }, [focusedSlot, slotW, x]);

  const lensStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const tint = accent ?? c.text;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, 10) }]}>
      <Glass radius={TAB_BAR_HEIGHT / 2} style={styles.bar}>
        <View style={StyleSheet.absoluteFill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} />
        {width > 0 && focusedSlot >= 0 && (
          <Animated.View pointerEvents="none" style={[styles.lensWrap, { width: slotW }, lensStyle]}>
            <Glass strong radius={(TAB_BAR_HEIGHT - 10) / 2} style={{ position: 'absolute', top: 0, bottom: 0, left: -3, right: -3 }} />
          </Animated.View>
        )}
        {slots.map((s) => {
          if (s.kind === 'pass') {
            return (
              <Pressable
                key="pass"
                accessibilityRole="button"
                accessibilityLabel="Open Festival Pass"
                onPress={() => {
                  haptic();
                  router.push('/pass');
                }}
                style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}>
                <Icon name="qr-code-outline" size={22} color={c.text} />
                <Text style={[styles.label, { color: c.text, fontFamily: font.bodyMed }]}>Pass</Text>
              </Pressable>
            );
          }
          const meta = icons[s.name];
          const focused = state.index === s.routeIndex;
          return (
            <Pressable
              key={s.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta[2]}
              onPress={() => {
                haptic();
                navigateToTab(s.key);
              }}
              style={({ pressed }) => [styles.item, pressed && !focused && { opacity: 0.6 }]}>
              <Icon name={focused ? meta[1] : meta[0]} size={22} color={focused ? tint : c.text} />
              <Text style={[styles.label, { color: focused ? tint : c.text, fontFamily: focused ? font.bodyBold : font.bodyMed }]}>
                {meta[2]}
              </Text>
            </Pressable>
          );
        })}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  bar: {
    width: '100%',
    maxWidth: 560,
    height: TAB_BAR_HEIGHT,
    flexDirection: 'row',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 10,
  },
  lensWrap: { position: 'absolute', top: 5, bottom: 5, left: 0 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11 },
});
