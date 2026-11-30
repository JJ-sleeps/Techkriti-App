// Core UI kit, "Programme" style (docs/DESIGN.md): flat, greys, hairlines, type-led.
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font, radius, space, useTheme } from '@/theme';

import { AppBackdrop } from './backdrop';
import { Glass } from './glass';

export * from './backdrop';
export * from './signal';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { c } = useTheme();
  return <Ionicons name={name} size={size} color={color ?? c.text} />;
}

export const haptic = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

const variants = {
  hero: { fontFamily: font.display, fontSize: 40, lineHeight: 44, letterSpacing: -1.2 },
  h1: { fontFamily: font.display, fontSize: 28, lineHeight: 33, letterSpacing: -0.6 },
  h2: { fontFamily: font.display, fontSize: 20, lineHeight: 25, letterSpacing: -0.3 },
  title: { fontFamily: font.bodyBold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: font.body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: font.mono, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: 'uppercase' },
  mono: { fontFamily: font.mono, fontSize: 13, lineHeight: 18 },
  monoLg: { fontFamily: font.monoBold, fontSize: 18, lineHeight: 22 },
  eyebrow: { fontFamily: font.mono, fontSize: 11, lineHeight: 14, letterSpacing: 1, textTransform: 'uppercase' },
} satisfies Record<string, TextStyle>;

type TProps = TextProps & {
  v?: keyof typeof variants;
  dim?: boolean;
  mute?: boolean;
  color?: string;
  center?: boolean;
};
export function T({ v = 'body', dim, mute, color, center, style, ...rest }: TProps) {
  const { c } = useTheme();
  return (
    <Text
      {...rest}
      style={[
        variants[v],
        { color: color ?? (mute ? c.textMute : dim ? c.textDim : c.text) },
        center && { textAlign: 'center' },
        style,
      ]}
    />
  );
}

/** Scrollable page with safe-area top and room for the tab bar. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  tabBar = true,
  refreshControl,
}: {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  tabBar?: boolean;
  refreshControl?: ComponentProps<typeof ScrollView>['refreshControl'];
}) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const pad: ViewStyle = {
    paddingTop: insets.top + space.lg,
    paddingHorizontal: padded ? space.lg : 0,
    paddingBottom: (tabBar ? 120 : space.xl) + insets.bottom,
    gap: space.xl,
  };
  if (!scroll)
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <AppBackdrop />
        <View style={[{ flex: 1 }, pad]}>{children}</View>
      </View>
    );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <AppBackdrop />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[pad, styles.maxWidth]}
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}>
        {children}
      </ScrollView>
    </View>
  );
}

/** Frosted-glass panel over the ambient backdrop. Use to group things; plain lists otherwise. */
export function Card({
  children,
  style,
  onPress,
  accent,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  /** border colour override (state only: signal / danger) */
  accent?: string;
}) {
  const inner: ViewStyle = { padding: space.lg, gap: space.sm };
  const edge = accent ? { borderWidth: 1, borderColor: accent } : null;
  if (!onPress)
    return (
      <Glass lite radius={PANEL_RADIUS} style={[inner, edge, style]}>
        {children}
      </Glass>
    );
  return (
    <Pressable
      onPress={() => {
        haptic();
        onPress();
      }}>
      {({ pressed }) => (
        <Glass lite strong={pressed} radius={PANEL_RADIUS} style={[inner, edge, style]}>
          {children}
        </Glass>
      )}
    </Pressable>
  );
}

export const PANEL_RADIUS = 18;

export function Row({ children, gap = space.sm, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const { c } = useTheme();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: c.border, marginLeft: inset }} />;
}

/** Neutral filter chip. Selected = inverted. `color` is ignored on purpose (no colour-coding). */
export function Chip({
  label,
  active,
  onPress,
  icon,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
  color?: string;
}) {
  const { c } = useTheme();
  const fg = active ? c.onAccent : c.textDim;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={() => {
        haptic();
        onPress?.();
      }}
      style={[styles.chip, { borderColor: active ? c.accent : c.border, backgroundColor: active ? c.accent : 'transparent' }]}>
      {icon && <Icon name={icon} size={14} color={fg} />}
      <Text style={{ fontFamily: font.bodyMed, fontSize: 13, color: fg }}>{label}</Text>
    </Pressable>
  );
}

/** Small label. Pass a state colour (signal/success/danger) only when it IS a state. */
export function Badge({ label, color, icon }: { label: string; color?: string; icon?: IconName }) {
  const { c } = useTheme();
  const col = color ?? c.textDim;
  return (
    <View style={[styles.badge, { borderColor: col === c.textDim || col === c.textMute ? c.border : col }]}>
      {icon && <Icon name={icon} size={11} color={col} />}
      <Text style={{ fontFamily: font.mono, fontSize: 10.5, letterSpacing: 0.6, textTransform: 'uppercase', color: col }}>{label}</Text>
    </View>
  );
}

type BtnProps = Omit<PressableProps, 'style' | 'children'> & {
  label: string;
  icon?: IconName;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};
export function Button({ label, icon, kind = 'primary', loading, disabled, onPress, style, ...rest }: BtnProps) {
  const { c } = useTheme();
  const bg = kind === 'primary' ? c.accent : kind === 'danger' ? c.danger : 'transparent';
  const fg = kind === 'primary' ? c.onAccent : kind === 'danger' ? '#fff' : c.text;
  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={(e) => {
        haptic();
        onPress?.(e);
      }}
      style={({ pressed }) => [
        styles.btn,
        { backgroundColor: bg },
        kind === 'secondary' && { borderColor: c.border, borderWidth: 1 },
        (disabled || loading) && { opacity: 0.4 },
        pressed && { opacity: 0.75 },
        style,
      ]}>
      <Row gap={space.sm} style={{ justifyContent: 'center' }}>
        {loading ? <ActivityIndicator color={fg} /> : icon && <Icon name={icon} size={17} color={fg} />}
        <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: fg }}>{label}</Text>
      </Row>
    </Pressable>
  );
}

/** Mono uppercase section label with an optional right action. */
export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between', marginBottom: -space.sm }}>
      <T v="label" mute>
        {title}
      </T>
      {action && (
        <Pressable onPress={onAction} hitSlop={12}>
          <T v="caption" color={c.textDim} style={{ textDecorationLine: 'underline' }}>
            {action}
          </T>
        </Pressable>
      )}
    </Row>
  );
}

export function Empty({ icon, title, body, children }: { icon: IconName; title: string; body?: string; children?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: space.xxl, gap: space.sm }}>
      <Icon name={icon} size={28} color={c.textMute} />
      <T v="title" center>
        {title}
      </T>
      {body && (
        <T v="caption" dim center>
          {body}
        </T>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  maxWidth: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 34,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'flex-start',
  },
  btn: { borderRadius: radius.sm, minHeight: 48, paddingHorizontal: space.lg, justifyContent: 'center' },
});
export * from './glass';
