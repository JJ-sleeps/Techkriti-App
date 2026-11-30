import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Switch, View } from 'react-native';

import { Badge, Button, Card, Chip, Empty, Icon, Row, Screen, ScreenHeader, SectionHeader, T } from '@/components/ui';
import { catalogFor } from '@/data';
import { isFakeClock } from '@/lib/clock';
import { backend } from '@/services/backend';
import { usePrefs } from '@/store/prefs';
import { passVerified, useSession } from '@/store/session';
import { space, useTheme } from '@/theme';

export default function Profile() {
  const { c } = useTheme();
  const user = useSession((s) => s.user);
  const profile = useSession((s) => s.profile);
  const registrations = useSession((s) => s.registrations);
  const payment = useSession((s) => s.payment);
  const verified = useSession(passVerified);
  const { theme, setTheme, reminders, setReminders, setGuest } = usePrefs();

  return (
    <Screen>
      <ScreenHeader eyebrow={profile ? profile.tkId : 'Guest'} title="Me" />

      {!user || !profile ? (
        <Card accent={c.accent}>
          <T v="h2">You’re exploring as a guest</T>
          <T v="caption" dim>
            Sign in with the Google account you used on techkriti.org to see your registrations, teams and pass.
          </T>
          <Button
            label="Continue with Google"
            icon="logo-google"
            onPress={() => {
              setGuest(false);
              router.push('/welcome');
            }}
          />
        </Card>
      ) : (
        <>
          <Card>
            <Row gap={space.md}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
                <T v="h2" color={c.onAccent}>
                  {profile.name.slice(0, 1).toUpperCase()}
                </T>
              </View>
              <View style={{ flex: 1 }}>
                <T v="h2">{profile.name}</T>
                <T v="caption" dim>
                  {profile.college} · {profile.city}
                </T>
              </View>
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
              <View>
                <T v="label" mute>
                  Techkriti ID
                </T>
                <T v="monoLg" selectable style={{ fontSize: 17 }}>
                  {profile.tkId}
                </T>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <T v="label" mute>
                  Festival Pass
                </T>
                <Badge
                  label={verified ? 'Verified' : payment?.status === 'submitted' ? 'Under review' : payment?.status === 'rejected' ? 'Rejected' : 'Not bought'}
                  color={verified ? c.success : payment?.status === 'rejected' ? c.danger : c.warning}
                />
              </View>
            </Row>
            {payment?.status === 'rejected' && payment.reason && (
              <T v="caption" color={c.danger}>
                Reason: {payment.reason}
              </T>
            )}
            {!verified && (
              <Button
                label={payment?.status === 'rejected' ? 'Resubmit payment' : 'Get Festival Pass'}
                kind="secondary"
                icon="card-outline"
                // Payments stay on the website for v1 (docs/PLAN.md §2.5).
                onPress={() => WebBrowser.openBrowserAsync('https://techkriti.org/dashboard')}
              />
            )}
          </Card>

          <SectionHeader title="My registrations" />
          {registrations.length === 0 ? (
            <Empty icon="trophy-outline" title="Not registered for anything yet">
              <Button label="Explore competitions" onPress={() => router.navigate('/competitions')} />
            </Empty>
          ) : (
            registrations.map((r) => {
              const item = catalogFor(r.eventId);
              const cls = item?.types?.find((t) => r.eventId.endsWith(':' + t.classKey));
              return (
                <Card key={r.id} onPress={item ? () => router.push({ pathname: '/competition/[id]', params: { id: item.id } }) : undefined}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <T v="title">
                      {item?.name ?? r.eventId}
                      {cls ? ` · ${cls.name}` : ''}
                    </T>
                    <Badge label={r.status} color={r.status === 'confirmed' ? c.success : r.status === 'cancelled' ? c.danger : c.warning} />
                  </Row>
                  <T v={r.mode === 'team' ? 'mono' : 'caption'} dim>
                    {r.mode === 'team' ? `TEAM ${r.teamId}` : 'Individual'}
                  </T>
                </Card>
              );
            })
          )}
        </>
      )}

      <SectionHeader title="Settings" />
      <Card>
        <T v="label" mute>
          Theme
        </T>
        <Row gap={space.sm}>
          {(['system', 'dark', 'light'] as const).map((t) => (
            <Chip key={t} label={t[0].toUpperCase() + t.slice(1)} active={theme === t} onPress={() => setTheme(t)} />
          ))}
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
          <View style={{ flex: 1 }}>
            <T v="title">Smart reminders</T>
            <T v="caption" dim>
              “Leave now” alerts for your events
            </T>
          </View>
          <Switch value={reminders} onValueChange={setReminders} trackColor={{ true: c.accent }} />
        </Row>
      </Card>

      <Card onPress={() => router.push('/help')}>
        <Row>
          <Icon name="help-buoy" color={c.danger} />
          <T v="title" style={{ flex: 1 }}>
            Help, SOS & lost and found
          </T>
          <Icon name="chevron-forward" color={c.textMute} />
        </Row>
      </Card>

      <Card onPress={() => router.push('/admin/login')}>
        <Row>
          <Icon name="shield-checkmark-outline" color={c.admin} />
          <T v="title" style={{ flex: 1 }}>
            Organiser login
          </T>
          <Icon name="chevron-forward" color={c.textMute} />
        </Row>
      </Card>

      {user && <Button label="Sign out" kind="ghost" icon="log-out-outline" onPress={() => backend.signOut()} />}
      <T v="caption" mute center>
        Backend: {backend.kind}
        {isFakeClock ? ' · fake clock on' : ''}
      </T>
    </Screen>
  );
}
