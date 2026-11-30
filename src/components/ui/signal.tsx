// Page-level pieces for the "Programme" style (docs/DESIGN.md).
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { font, space, useTheme } from '@/theme';
import { Glass } from './glass';

/** Small mono label + big title + optional right action. */
export function ScreenHeader({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: space.md }}>
      <View style={{ flex: 1, gap: 4 }}>
        {eyebrow && (
          <Text style={{ fontFamily: font.mono, fontSize: 11, letterSpacing: 1, color: c.textMute, textTransform: 'uppercase' }}>{eyebrow}</Text>
        )}
        <Text style={{ fontFamily: font.display, fontSize: 34, lineHeight: 38, letterSpacing: -1, color: c.text }} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}

/**
 * The one emphasised block on a screen: a slightly stronger border, no colour.
 * (Name kept from the previous design so call sites stay readable.)
 */
export function GlowCard({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; colors?: unknown }) {
  // The emphasised panel: brighter frosted glass.
  const base: ViewStyle = { padding: space.lg + 2, gap: space.sm };
  if (!onPress)
    return (
      <Glass lite strong radius={22} style={[base, style]}>
        {children}
      </Glass>
    );
  return (
    <Pressable onPress={onPress}>
      {({ pressed }) => (
        <Glass lite strong radius={22} style={[base, pressed && { opacity: 0.85 }, style]}>
          {children}
        </Glass>
      )}
    </Pressable>
  );
}

/** Status in mono with a small dot. Colour only when it is a state (live/changed/error). */
export function StatusPill({ label, color }: { label: string; color?: string; pulse?: boolean }) {
  const { c } = useTheme();
  const col = color ?? c.textMute;
  return (
    <View style={styles.pill}>
      <View style={[styles.dot, { backgroundColor: col }]} />
      <Text style={{ fontFamily: font.mono, fontSize: 11, letterSpacing: 0.6, color: col, textTransform: 'uppercase' }}>{label}</Text>
    </View>
  );
}

/** Removed in the Programme redesign (decoration). Kept as a no-op for old imports. */
export function GridBackdrop(_: { height?: number }) {
  return null;
}

const styles = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  dot: { width: 6, height: 6, borderRadius: 3 },
});

