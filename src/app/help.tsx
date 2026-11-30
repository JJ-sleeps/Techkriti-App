import { router } from 'expo-router';
import { Linking } from 'react-native';

import { Card, Icon, Row, Screen, SectionHeader, T, type IconName } from '@/components/ui';
import { space, useTheme } from '@/theme';

// PLACEHOLDER numbers. Replace with the real help desk / medical / security lines before release.
const CONTACTS: { label: string; sub: string; phone: string; icon: IconName; danger?: boolean }[] = [
  { label: 'Medical emergency', sub: 'Health Centre, 24×7 ambulance', phone: '+910000000001', icon: 'medkit', danger: true },
  { label: 'Campus security', sub: 'Fights, harassment, lost child', phone: '+910000000002', icon: 'shield', danger: true },
  { label: 'Techkriti help desk', sub: 'Pass, registration, venues', phone: '+910000000003', icon: 'information-circle' },
  { label: 'Lost & found', sub: 'At the help desk next to LHC', phone: '+910000000003', icon: 'search' },
];

export default function Help() {
  const { c } = useTheme();
  return (
    <Screen tabBar={false}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="h1">Help & SOS</T>
        <T v="title" color={c.accent} onPress={() => router.back()} style={{ padding: space.sm }}>
          Done
        </T>
      </Row>
      <T v="body" dim>
        One tap calls. If it’s life-threatening, call 112 as well.
      </T>
      {CONTACTS.map((x) => (
        <Card key={x.label} onPress={() => Linking.openURL(`tel:${x.phone}`)} accent={x.danger ? c.danger : undefined}>
          <Row gap={space.md}>
            <Icon name={x.icon} size={26} color={x.danger ? c.danger : c.accent} />
            <T v="title" style={{ flex: 1 }}>
              {x.label}
              {'\n'}
              <T v="caption" dim>
                {x.sub}
              </T>
            </T>
            <Icon name="call" color={x.danger ? c.danger : c.accent} />
          </Row>
        </Card>
      ))}
      <SectionHeader title="Find on map" />
      <Card onPress={() => router.navigate({ pathname: '/map', params: { focus: 'help-main' } })}>
        <Row>
          <Icon name="location" color={c.accent} />
          <T v="title" style={{ flex: 1 }}>
            Help desk location
          </T>
        </Row>
      </Card>
      <Card onPress={() => router.navigate({ pathname: '/map', params: { focus: 'health' } })}>
        <Row>
          <Icon name="location" color={c.danger} />
          <T v="title" style={{ flex: 1 }}>
            Health Centre location
          </T>
        </Row>
      </Card>
    </Screen>
  );
}
