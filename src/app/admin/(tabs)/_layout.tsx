import { Tabs } from 'expo-router/js-tabs';

import { PillTabBar, type TabIcons } from '@/components/TabBar';
import { useSession } from '@/store/session';
import { useTheme } from '@/theme';

const ADMIN_ICONS: TabIcons = {
  index: ['pulse-outline', 'pulse', 'Live'],
  announce: ['megaphone-outline', 'megaphone', 'Announce'],
  schedule: ['time-outline', 'time', 'Schedule'],
  results: ['podium-outline', 'podium', 'Results'],
  crowd: ['fast-food-outline', 'fast-food', 'Food'],
  scan: ['scan-outline', 'scan', 'Scan'],
};

// Volunteers: scanner + crowd meter only (docs/PLAN.md §2.8).
const VOLUNTEER_ICONS: TabIcons = { scan: ADMIN_ICONS.scan, crowd: ADMIN_ICONS.crowd };

export default function AdminTabs() {
  const { c } = useTheme();
  const role = useSession((s) => s.user?.role);
  const volunteer = role === 'volunteer';
  return (
    <Tabs
      tabBar={(p) => <PillTabBar {...p} icons={volunteer ? VOLUNTEER_ICONS : ADMIN_ICONS} accent={c.admin} />}
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="announce" />
      <Tabs.Screen name="schedule" />
      <Tabs.Screen name="results" />
      <Tabs.Screen name="crowd" />
      <Tabs.Screen name="scan" />
    </Tabs>
  );
}
