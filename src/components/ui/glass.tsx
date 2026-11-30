// Liquid-glass surface for FLOATING CHROME ONLY (tab bar, map overlays, back buttons).
// iOS 26+: native Liquid Glass via expo-glass-effect. Elsewhere: blur + translucent fill +
// light hairline edge + a soft top sheen, which reads as glass over moving content.

import { BlurView } from 'expo-blur';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

const nativeGlass = Platform.OS === 'ios' && isLiquidGlassAvailable();

export function Glass({
  children,
  style,
  radius = 28,
  interactive,
  strong,
  lite,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  /** native: reacts to touch (iOS 26 shimmer) */
  interactive?: boolean;
  /** brighter glass, e.g. the selected-tab lens */
  strong?: boolean;
  /** Content panels: frosted look without a live blur (cheap; the backdrop is static). */
  lite?: boolean;
}) {
  const { c, dark } = useTheme();

  if (nativeGlass && !lite) {
    return (
      <GlassView
        glassEffectStyle={strong ? 'clear' : 'regular'}
        isInteractive={interactive}
        colorScheme={dark ? 'dark' : 'light'}
        style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
        {children}
      </GlassView>
    );
  }

  return (
    <View style={[{ borderRadius: radius, overflow: 'hidden' }, style]}>
      {!lite && (
        <BlurView
          intensity={strong ? 30 : 50}
          tint={dark ? 'dark' : 'light'}
          blurMethod={Platform.OS === 'android' ? 'dimezisBlurViewSdk31Plus' : undefined}
          style={StyleSheet.absoluteFill}
        />
      )}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: strong
              ? dark
                ? 'rgba(255,255,255,0.12)'
                : 'rgba(255,255,255,0.55)'
              : lite
                ? c.glassPanel
                : c.glassFill,
          },
        ]}
      />
      {/* specular sheen along the top edge */}
      <LinearGradient
        pointerEvents="none"
        colors={[dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.7)', 'rgba(255,255,255,0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 0.55 }}
        style={StyleSheet.absoluteFill}
      />
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: StyleSheet.hairlineWidth, borderColor: strong ? 'rgba(255,255,255,0.35)' : c.glassEdge }]}
      />
      {children}
    </View>
  );
}
