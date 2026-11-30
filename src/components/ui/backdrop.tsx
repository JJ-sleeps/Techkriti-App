// Ambient backdrop behind every screen so glass surfaces have something to frost.
// Neutral light blooms on near-black (no rainbow, per docs/DESIGN.md). Static = no battery cost.

import { StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';

type Bloom = { id: string; cx: string; cy: string; rx: string; ry: string; color: string; opacity: number };

const DARK: Bloom[] = [
  { id: 'a', cx: '12%', cy: '6%', rx: '75%', ry: '38%', color: '#FFFFFF', opacity: 0.11 },
  { id: 'b', cx: '100%', cy: '48%', rx: '70%', ry: '34%', color: '#9AAFC4', opacity: 0.12 },
  { id: 'c', cx: '20%', cy: '100%', rx: '80%', ry: '32%', color: '#FFFFFF', opacity: 0.06 },
];

const LIGHT: Bloom[] = [
  { id: 'a', cx: '10%', cy: '4%', rx: '80%', ry: '40%', color: '#FFFFFF', opacity: 0.95 },
  { id: 'b', cx: '100%', cy: '50%', rx: '70%', ry: '34%', color: '#C9D3DE', opacity: 0.7 },
  { id: 'c', cx: '15%', cy: '100%', rx: '80%', ry: '30%', color: '#E3DDD2', opacity: 0.8 },
];

export function AppBackdrop() {
  const { c, dark } = useTheme();
  const blooms = dark ? DARK : LIGHT;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
      <Svg width="100%" height="100%">
        <Defs>
          {blooms.map((b) => (
            <RadialGradient key={b.id} id={`bloom-${b.id}`} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor={b.color} stopOpacity={b.opacity} />
              <Stop offset="1" stopColor={b.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={c.bg} />
        {blooms.map((b) => (
          <Ellipse key={b.id} cx={b.cx} cy={b.cy} rx={b.rx} ry={b.ry} fill={`url(#bloom-${b.id})`} />
        ))}
      </Svg>
    </View>
  );
}
