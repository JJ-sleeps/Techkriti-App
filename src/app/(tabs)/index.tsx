import { router } from 'expo-router';
import { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { EmergencyBanner } from '@/components/EmergencyBanner';
import { resultTitle } from '@/components/ResultsView';
import { SlotRow, StatusBadge } from '@/components/SlotRow';
import { Button, Glass, GlowCard, haptic, Icon, PANEL_RADIUS, Row, Screen, ScreenHeader, SectionHeader, T, type IconName } from '@/components/ui';
import { pois, useLiveSlots, venueName } from '@/data';
import { festDayOf, istTime, relative } from '@/lib/clock';
import { useMyLocation, walkTo } from '@/lib/location';
import type { LiveSlot } from '@/lib/schedule';
import { usePrefs } from '@/store/prefs';
import { passVerified, useSession } from '@/store/session';
import { radius, space, useTheme } from '@/theme';

export default function Home() {
  const { c } = useTheme();
  const { slots, now } = useLiveSlots();
  const profile = useSession((s) => s.profile);
  const registrations = useSession((s) => s.registrations);
  const starred = usePrefs((s) => s.starred);
  const day = festDayOf(now);

  const myEventIds = useMemo(() => new Set(registrations.map((r) => r.eventId.split(':').slice(0, 2).join(':'))), [registrations]);
  const upcoming = slots.filter((s) => s.status !== 'ended' && s.status !== 'cancelled');
  const liveNow = upcoming.filter((s) => s.status === 'live');
  const upNext = upcoming.filter((s) => s.status !== 'live').slice(0, 3);
  const myNext = upcoming.find((s) => (s.eventId && myEventIds.has(s.eventId)) || starred.includes(s.id));
  const firstName = profile?.name?.split(' ')[0];

  return (
    <Screen>
      <ScreenHeader
        eyebrow={day ? `Day ${day} of 4 — ${istTime(now)} IST` : 'IIT Kanpur — 33rd edition'}
        title={firstName ? `Hi, ${firstName}` : 'Techkriti’27'}
        right={
          <Pressable onPress={() => router.push('/help')} accessibilityLabel="Help and SOS" hitSlop={8} style={[styles.sos, { borderColor: c.border }]}>
            <Icon name="medical-outline" size={18} color={c.danger} />
            <T v="label" color={c.danger}>
              SOS
            </T>
          </Pressable>
        }
      />

      <EmergencyBanner />

      {myNext ? <NextForYou slot={myNext} now={now} /> : <Intro />}

      <QuickAccess />

      {liveNow.length > 0 && (
        <View>
          <SectionHeader title={`Live now — ${liveNow.length}`} action="Full schedule" onAction={() => router.navigate('/schedule')} />
          <View style={{ marginTop: space.sm }}>
            {liveNow.slice(0, 4).map((s) => (
              <SlotRow key={s.id} slot={s} now={now} />
            ))}
          </View>
        </View>
      )}

      <Announcements />
      <LatestResults />

      {upNext.length > 0 && (
        <View>
          <SectionHeader title="Up next" />
          <View style={{ marginTop: space.sm }}>
            {upNext.map((s) => (
              <SlotRow key={s.id} slot={s} now={now} />
            ))}
          </View>
        </View>
      )}
    </Screen>
  );
}

function NextForYou({ slot, now }: { slot: LiveSlot; now: number }) {
  const { c } = useTheme();
  const me = useMyLocation(Platform.OS !== 'web');
  const walk = walkTo(slot.venue, me);
  const minsAway = Math.round((slot.startMs - now) / 60_000);
  const leaveNow = walk !== null && minsAway > 0 && minsAway <= walk + 5;
  const live = slot.status === 'live';

  return (
    <GlowCard>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label" mute>
          Next for you
        </T>
        {(live || slot.status !== 'on_time') && <StatusBadge slot={slot} />}
      </Row>
      <T v="monoLg" color={live ? c.signal : c.text} style={{ fontSize: 34, lineHeight: 40, marginTop: space.xs }}>
        {live ? 'Now' : relative(slot.startMs, now)}
      </T>
      <T v="h2">
        {slot.title}
        {slot.round ? <T v="h2" dim>{` — ${slot.round}`}</T> : null}
      </T>
      <T v="caption" dim>
        {istTime(slot.startMs)}–{istTime(slot.endMs)} · {venueName(slot.venue)}
        {walk !== null ? ` · ${walk} min walk` : ''}
      </T>
      {leaveNow && (
        <T v="label" color={c.signal} style={{ marginTop: space.xs }}>
          Leave now to make it on time
        </T>
      )}
      <Row gap={space.sm} style={{ marginTop: space.sm }}>
        <Button label="Directions" icon="navigate-outline" onPress={() => router.navigate({ pathname: '/map', params: { focus: slot.venue } })} style={{ flex: 1 }} />
        {slot.eventId && (
          <Button
            label="Details"
            kind="secondary"
            onPress={() => router.push({ pathname: '/competition/[id]', params: { id: slot.eventId!.split(':').slice(0, 2).join(':') } })}
            style={{ flex: 1 }}
          />
        )}
      </Row>
    </GlowCard>
  );
}

function Intro() {
  return (
    <View style={{ gap: space.md }}>
      <T v="hero">
        Build. Break.{'\n'}Compete.
      </T>
      <T v="body" dim>
        Bookmark events to build your own timeline, or register for a competition with your techkriti.org account.
      </T>
      <Button label="Browse competitions" kind="secondary" icon="arrow-forward" onPress={() => router.navigate('/competitions')} style={{ alignSelf: 'flex-start' }} />
    </View>
  );
}

function QuickAccess() {
  const verified = useSession(passVerified);
  const signedIn = useSession((s) => !!s.profile);
  const crowd = useSession((s) => s.crowd);
  const eateries = pois.filter((p) => p.type === 'eatery');
  const free = eateries.filter((p) => crowd[p.id] === 'green').length;

  return (
    <View style={styles.grid}>
      <Tile icon="qr-code-outline" title="Pass" sub={!signedIn ? 'Sign in' : verified ? 'Valid' : 'Pending'} onPress={() => router.push('/pass')} />
      <Tile icon="map-outline" title="Map" sub="Venues, help" onPress={() => router.navigate('/map')} />
      <Tile icon="restaurant-outline" title="Food" sub={`${free}/${eateries.length} no queue`} onPress={() => router.navigate({ pathname: '/map', params: { layer: 'eatery' } })} />
      <Tile icon="bookmark-outline" title="My timeline" sub="Saved events" onPress={() => router.navigate('/schedule')} />
    </View>
  );
}

function Tile({ icon, title, sub, onPress }: { icon: IconName; title: string; sub: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={() => {
        haptic();
        onPress();
      }}
      style={styles.tileWrap}>
      {({ pressed }) => (
        <Glass lite strong={pressed} radius={PANEL_RADIUS} style={styles.tile}>
          <Icon name={icon} size={20} color={c.text} />
          <View>
            <T v="title">{title}</T>
            <T v="mono" dim style={{ fontSize: 11 }}>
              {sub}
            </T>
          </View>
        </Glass>
      )}
    </Pressable>
  );
}

function Announcements() {
  const { c } = useTheme();
  const announcements = useSession((s) => s.announcements);
  if (announcements.length === 0) return null;
  return (
    <View>
      <SectionHeader title="Announcements" />
      <View style={{ marginTop: space.sm }}>
        {announcements.slice(0, 3).map((a) => {
          const alert = a.type === 'ALERT';
          return (
            <View key={a.id} style={[styles.listRow, { borderBottomColor: c.border }]}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="label" color={alert ? c.signal : c.textMute}>
                  {alert ? 'Alert' : 'Info'}
                  {a.pinned ? ' — pinned' : ''}
                </T>
                <T v="mono" mute style={{ fontSize: 11 }}>
                  {istTime(a.createdAt)}
                </T>
              </Row>
              <T v="title">{a.title}</T>
              <T v="caption" dim>
                {a.body}
              </T>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function LatestResults() {
  const { c } = useTheme();
  const results = useSession((s) => s.results);
  const latest = Object.values(results)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 2);
  if (latest.length === 0) return null;
  return (
    <View>
      <SectionHeader title="Results" />
      <View style={{ marginTop: space.sm }}>
        {latest.map((r) => {
          const top = r.standings[0]?.name;
          const lastRound = r.rounds[r.rounds.length - 1];
          const decided = r.rounds.flatMap((x) => x.matches).filter((m) => m.winner).length;
          return (
            <Pressable
              key={`${r.eventKey}-${r.label}`}
              onPress={() => router.push({ pathname: '/competition/[id]', params: { id: `competition:${r.eventKey}` } })}
              style={({ pressed }) => [styles.listRow, { borderBottomColor: c.border }, pressed && { backgroundColor: c.surface }]}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T v="title" style={{ flex: 1 }} numberOfLines={1}>
                  {resultTitle(r)}
                </T>
                <T v="label" color={r.final ? c.textDim : c.signal}>
                  {r.final ? 'Final' : 'Live'}
                </T>
              </Row>
              <T v="caption" dim>
                {top ? `1st — ${top}` : lastRound ? `${lastRound.name}: ${decided} match${decided === 1 ? '' : 'es'} decided` : 'Updated'}
                {`  ·  ${istTime(r.updatedAt)}`}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sos: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 36, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tileWrap: { flexGrow: 1, flexBasis: '45%' },
  tile: { minHeight: 96, padding: space.md + 2, justifyContent: 'space-between' },
  listRow: { paddingVertical: space.md + 2, gap: 3, borderBottomWidth: StyleSheet.hairlineWidth },
});
