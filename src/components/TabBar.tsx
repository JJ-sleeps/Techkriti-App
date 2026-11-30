import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic, Icon, T, type IconName } from '@/components/ui';
import { gradient, radius, useTheme } from '@/theme';

export type TabIcons = Record<string, [IconName, IconName, string]>;

const ICONS: TabIcons = {
  index: ['home-outline', 'home', 'Home'],
  schedule: ['calendar-outline', 'calendar', 'Schedule'],
  competitions: ['trophy-outline', 'trophy', 'Compete'],
  map: ['map-outline', 'map', 'Map'],
  profile: ['person-circle-outline', 'person-circle', 'Me'],
};

/** Participant tab bar: floating pill + the always-one-tap-away Pass button. */
export function TabBar(props: BottomTabBarProps) {
  return <PillTabBar {...props} icons={ICONS} showPass />;
}

/** Floating pill tab bar with blur. Admin mode passes its own icons + red accent. */
export function PillTabBar({
  state,
  navigateToTab,
  icons,
  accent,
  showPass,
}: BottomTabBarProps & { icons: TabIcons; accent?: string; showPass?: boolean }) {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 12);
  const tint = accent ?? c.accent;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      {showPass && (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open Festival Pass"
        onPress={() => {
          haptic();
          router.push('/pass');
        }}
        style={({ pressed }) => [styles.fab, pressed && { transform: [{ scale: 0.94 }] }]}>
        <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fabInner}>
          <Icon name="qr-code" size={24} color="#fff" />
        </LinearGradient>
      </Pressable>
      )}

      <View style={[styles.bar, { borderColor: accent ?? c.border }]}>
        <BlurView
          intensity={Platform.OS === 'android' ? 0 : 60}
          tint={dark ? 'dark' : 'light'}
          style={[StyleSheet.absoluteFill, { backgroundColor: Platform.OS === 'android' ? c.surface + 'F2' : c.surface + '99' }]}
        />
        {state.routes.map((route, i) => {
          const meta = icons[route.name];
          if (!meta) return null;
          const focused = state.index === i;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={meta[2]}
              onPress={() => {
                haptic();
                navigateToTab(route.key);
              }}
              style={styles.item}>
              <Icon name={focused ? meta[1] : meta[0]} size={22} color={focused ? tint : c.textMute} />
              <T v="label" color={focused ? c.text : c.textMute} style={{ fontSize: 10, letterSpacing: 0.3, textTransform: 'none' }}>
                {meta[2]}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 520,
    height: 64,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    paddingHorizontal: 6,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 44 },
  fab: {
    position: 'absolute',
    right: 4,
    top: -68,
    borderRadius: 28,
    shadowColor: '#7C5CFF',
    shadowOpacity: 0.5,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  fabInner: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
});
