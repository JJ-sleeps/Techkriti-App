import { View } from 'react-native';

import { Icon, Row, T } from '@/components/ui';
import { useSession } from '@/store/session';
import { radius, space, useTheme } from '@/theme';

/** Realtime banner from `config/app.emergencyBanner` (admin → App control). */
export function EmergencyBanner() {
  const { c } = useTheme();
  const text = useSession((s) => s.config.emergencyBanner);
  if (!text) return null;
  return (
    <View
      accessibilityRole="alert"
      style={{ backgroundColor: c.danger, borderRadius: radius.md, padding: space.md }}>
      <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
        <Icon name="megaphone" size={18} color="#fff" />
        <T v="title" color="#fff" style={{ flex: 1 }}>
          {text}
        </T>
      </Row>
    </View>
  );
}
