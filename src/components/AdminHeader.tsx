import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Badge, Row, T } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { backend } from '@/services/backend';
import { useSession } from '@/store/session';
import { space, useTheme } from '@/theme';

/** Red-accented header so nobody confuses organiser mode with the participant app. */
export function AdminHeader({ title }: { title: string }) {
  const { c } = useTheme();
  const user = useSession((s) => s.user);
  return (
    <View style={{ gap: space.xs }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Badge label={`Organiser · ${user?.role ?? ''}`} color={c.admin} icon="shield-checkmark" />
        <Pressable
          hitSlop={10}
          onPress={async () => {
            if (await confirm('Switch back?', 'This signs out of the organiser account.', 'Sign out')) {
              await backend.signOut();
              router.replace('/');
            }
          }}>
          <T v="caption" color={c.admin}>
            Switch back
          </T>
        </Pressable>
      </Row>
      <T v="h1">{title}</T>
      <T v="caption" mute>
        {user?.email}
      </T>
    </View>
  );
}
