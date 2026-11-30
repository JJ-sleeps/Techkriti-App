import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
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

import { font, gradient, radius, space, useTheme } from '@/theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];
export function Icon({ name, size = 20, color }: { name: IconName; size?: number; color?: string }) {
  const { c } = useTheme();
  return <Ionicons name={name} size={size} color={color ?? c.text} />;
}

export const haptic = () => {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
};

const variants = {
  hero: { fontFamily: font.display, fontSize: 40, lineHeight: 44, letterSpacing: -1 },
  h1: { fontFamily: font.display, fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
  h2: { fontFamily: font.display, fontSize: 20, lineHeight: 26 },
  title: { fontFamily: font.bodyBold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: font.body, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: font.body, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: font.bodyMed, fontSize: 11, lineHeight: 14, letterSpacing: 1, textTransform: 'uppercase' },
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

/** Scrollable page with safe-area top and room for the floating tab bar. */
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
    paddingTop: insets.top + space.md,
    paddingHorizontal: padded ? space.lg : 0,
    paddingBottom: (tabBar ? 110 : space.xl) + insets.bottom,
    gap: space.lg,
  };
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: c.bg }, pad]}>{children}</View>;
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: c.bg }}
      contentContainerStyle={[pad, styles.maxWidth]}
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  );
}

export function Card({
  children,
  style,
  onPress,
  accent,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  accent?: string;
}) {
  const { c } = useTheme();
  const base: ViewStyle = {
    backgroundColor: c.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: accent ?? c.border,
    padding: space.lg,
    gap: space.sm,
  };
  if (!onPress) return <View style={[base, style]}>{children}</View>;
  return (
    <Pressable
      onPress={() => {
        haptic();
        onPress();
      }}
      style={({ pressed }) => [base, pressed && { opacity: 0.85, transform: [{ scale: 0.985 }] }, style]}>
      {children}
    </Pressable>
  );
}

export function Row({ children, gap = space.sm, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
}

export function Chip({
  label,
  active,
  onPress,
  icon,
  color,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  icon?: IconName;
  color?: string;
}) {
  const { c } = useTheme();
  const tint = color ?? c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      onPress={() => {
        haptic();
        onPress?.();
      }}
      style={[
        styles.chip,
        { borderColor: active ? tint : c.border, backgroundColor: active ? tint + '26' : c.surface },
      ]}>
      {icon && <Icon name={icon} size={14} color={active ? tint : c.textDim} />}
      <T v="caption" color={active ? tint : c.textDim} style={{ fontFamily: font.bodyMed }}>
        {label}
      </T>
    </Pressable>
  );
}

export function Badge({ label, color, icon }: { label: string; color: string; icon?: IconName }) {
  return (
    <View style={[styles.badge, { backgroundColor: color + '22' }]}>
      {icon && <Icon name={icon} size={12} color={color} />}
      <T v="label" color={color} style={{ letterSpacing: 0.4 }}>
        {label}
      </T>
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
  const fg = kind === 'primary' || kind === 'danger' ? '#fff' : kind === 'ghost' ? c.accent : c.text;
  const inner = (
    <Row gap={space.sm} style={{ justifyContent: 'center' }}>
      {loading ? <ActivityIndicator color={fg} /> : icon && <Icon name={icon} size={18} color={fg} />}
      <T v="title" color={fg}>
        {label}
      </T>
    </Row>
  );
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
        kind === 'secondary' && { backgroundColor: c.surfaceHi, borderColor: c.border, borderWidth: 1 },
        kind === 'danger' && { backgroundColor: c.danger },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}>
      {kind === 'primary' ? (
        <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.btnGrad}>
          {inner}
        </LinearGradient>
      ) : (
        <View style={styles.btnGrad}>{inner}</View>
      )}
    </Pressable>
  );
}

export function SectionHeader({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
      <T v="h2">{title}</T>
      {action && (
        <Pressable onPress={onAction} hitSlop={12}>
          <T v="caption" color={c.accent}>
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
    <Card style={{ alignItems: 'center', paddingVertical: space.xxl }}>
      <Icon name={icon} size={32} color={c.textMute} />
      <T v="title" center>
        {title}
      </T>
      {body && (
        <T v="caption" dim center>
          {body}
        </T>
      )}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  maxWidth: { width: '100%', maxWidth: 720, alignSelf: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    minHeight: 36,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  btn: { borderRadius: radius.md, overflow: 'hidden', minHeight: 50 },
  btnGrad: { flex: 1, minHeight: 50, paddingHorizontal: space.lg, justifyContent: 'center' },
});
