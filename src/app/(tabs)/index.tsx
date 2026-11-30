import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { EmergencyBanner } from '@/components/EmergencyBanner';
import { resultTitle } from '@/components/ResultsView';
import { SlotRow, StatusBadge } from '@/components/SlotRow';
import { Badge, Button, Card, Icon, Row, Screen, SectionHeader, T, type IconName } from '@/components/ui';
import { useLiveSlots, venueName } from '@/data';
import { festDayOf, istTime, relative } from '@/lib/clock';
import { useMyLocation, walkTo } from '@/lib/location';
import { usePrefs } from '@/store/prefs';
import { useSession } from '@/store/session';
import { font, gradient, radius, space, useTheme } from '@/theme';

export default function Home() {
  const { c } = useTheme();
  const { slots, now } = useLiveSlots();
  const profile = useSession((s) => s.profile);
  const registrations = useSession((s) => s.registrations);
  const announcements = useSession((s) => s.announcements);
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
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <T v="label" mute>
            {day ? `Day ${day} of 4` : 'Techkriti’27 · IIT Kanpur'}
          </T>
          <T v="h1">{firstName ? `Hey ${firstName}` : 'Techkriti’27'}</T>
        </View>
        <Pressable onPress={() => router.push('/help')} accessibilityLabel="Help and SOS" hitSlop={8}>
          <View style={[styles.sos, { backgroundColor: c.danger + '22' }]}>
            <Icon name="medkit" size={20} color={c.danger} />
          </View>
        </Pressable>
      </Row>

      <EmergencyBanner />

      {/* My next event (the hero) */}
      {myNext ? <MyNextCard slotId={myNext.id} /> : <HeroCard />}

      {/* Announcements */}
      {announcements.length > 0 && (
        <>
          <SectionHeader title="Announcements" />
          {announcements.slice(0, 3).map((a) => (
            <Card key={a.id} accent={a.type === 'ALERT' ? c.warning : undefined}>
              <Row gap={6}>
                {a.pinned && <Icon name="pin" size={14} color={c.warning} />}
                <Badge label={a.type === 'ALERT' ? 'Alert' : 'Info'} color={a.type === 'ALERT' ? c.warning : c.accent2} />
                <T v="caption" mute style={{ marginLeft: 'auto' }}>
                  {istTime(a.createdAt)}
                </T>
              </Row>
              <T v="title">{a.title}</T>
              <T v="caption" dim>
                {a.body}
              </T>
            </Card>
          ))}
        </>
      )}

      {/* Quick tiles (bento) */}
      <View style={styles.bento}>
        <Tile icon="qr-code" label="My Pass" onPress={() => router.push('/pass')} big />
        <Tile icon="map" label="Map" onPress={() => router.navigate('/map')} />
        <Tile icon="fast-food" label="Food" onPress={() => router.navigate({ pathname: '/map', params: { layer: 'eatery' } })} />
        <Tile icon="help-buoy" label="Help" onPress={() => router.push('/help')} />
      </View>

      {liveNow.length > 0 && (
        <>
          <SectionHeader title="Live now" action="Schedule" onAction={() => router.navigate('/schedule')} />
          {liveNow.slice(0, 4).map((s) => (
            <SlotRow key={s.id} slot={s} now={now} />
          ))}
        </>
      )}

      <LatestResults />

      {upNext.length > 0 && (
        <>
          <SectionHeader title="Up next" />
          {upNext.map((s) => (
            <SlotRow key={s.id} slot={s} now={now} />
          ))}
        </>
      )}
    </Screen>
  );
}

function MyNextCard({ slotId }: { slotId: string }) {
  const { c } = useTheme();
  const { slots, now } = useLiveSlots();
  const me = useMyLocation(Platform.OS !== 'web');
  const slot = slots.find((s) => s.id === slotId);
  if (!slot) return null;
  const walk = walkTo(slot.venue, me);
  const minsAway = Math.round((slot.startMs - now) / 60_000);
  const leaveNow = walk !== null && minsAway > 0 && minsAway <= walk + 5;

  return (
    <LinearGradient colors={[c.accent + '40', c.accent2 + '18']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { borderColor: c.accent + '55' }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T v="label" color={c.accent2}>
          Your next event
        </T>
        <StatusBadge slot={slot} />
      </Row>
      <T v="h1">{slot.title}</T>
      {slot.round && (
        <T v="body" dim>
          {slot.round}
        </T>
      )}
      <Row gap={space.lg} style={{ flexWrap: 'wrap' }}>
        <Row gap={4}>
          <Icon name="time-outline" size={16} color={c.textDim} />
          <T v="caption" dim>
            {istTime(slot.startMs)} · {slot.status === 'live' ? 'happening now' : relative(slot.startMs, now)}
          </T>
        </Row>
        <Row gap={4}>
          <Icon name="location-outline" size={16} color={c.textDim} />
          <T v="caption" dim>
            {venueName(slot.venue)}
          </T>
        </Row>
        {walk !== null && (
          <Row gap={4}>
            <Icon name="walk-outline" size={16} color={c.textDim} />
            <T v="caption" dim>
              {walk} min walk
            </T>
          </Row>
        )}
      </Row>
      {leaveNow && <Badge label="Leave now to make it on time" color={c.warning} icon="alarm" />}
      <Button
        label="Navigate"
        icon="navigate"
        onPress={() => router.navigate({ pathname: '/map', params: { focus: slot.venue } })}
        style={{ marginTop: space.sm }}
      />
    </LinearGradient>
  );
}

/** Spectator hook: the two most recently updated results. */
function LatestResults() {
  const { c } = useTheme();
  const results = useSession((s) => s.results);
  const latest = Object.values(results)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 2);
  if (latest.length === 0) return null;
  return (
    <>
      <SectionHeader title="Latest results" />
      {latest.map((r) => {
        const top = r.standings[0]?.name;
        const lastRound = r.rounds[r.rounds.length - 1];
        const decided = r.rounds.flatMap((x) => x.matches).filter((m) => m.winner).length;
        return (
          <Card
            key={`${r.eventKey}-${r.label}`}
            onPress={() => router.push({ pathname: '/competition/[id]', params: { id: `competition:${r.eventKey}` } })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T v="title" style={{ flex: 1 }} numberOfLines={1}>
                {resultTitle(r)}
              </T>
              <Badge label={r.final ? 'Final' : 'Live'} color={r.final ? c.success : c.warning} />
            </Row>
            <T v="caption" dim>
              {top ? `🥇 ${top}` : lastRound ? `${lastRound.name} · ${decided} match${decided === 1 ? '' : 'es'} decided` : 'Updated'} · {istTime(r.updatedAt)}
            </T>
          </Card>
        );
      })}
    </>
  );
}

function HeroCard() {
  const { c } = useTheme();
  return (
    <LinearGradient colors={gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
      <T v="label" color="#ffffffcc">
        Asia’s biggest tech fest is back
      </T>
      <T v="hero" color="#fff">
        Build. Break.{'\n'}Compete.
      </T>
      <T v="body" color="#ffffffdd">
        Star events to build your timeline, or register for a competition.
      </T>
      <Pressable onPress={() => router.navigate('/competitions')} style={[styles.heroBtn, { backgroundColor: '#ffffff' }]}>
        <T v="title" color={c.accent} style={{ fontFamily: font.bodyBold }}>
          Explore competitions →
        </T>
      </Pressable>
    </LinearGradient>
  );
}

function Tile({ icon, label, onPress, big }: { icon: IconName; label: string; onPress: () => void; big?: boolean }) {
  const { c } = useTheme();
  return (
    <Card onPress={onPress} style={[styles.tile, big && styles.tileBig]}>
      <Icon name={icon} size={big ? 30 : 22} color={big ? c.accent : c.text} />
      <T v="title">{label}</T>
    </Card>
  );
}

const styles = StyleSheet.create({
  sos: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  hero: { borderRadius: radius.lg, padding: space.xl, gap: space.sm, borderWidth: StyleSheet.hairlineWidth, borderColor: 'transparent' },
  heroBtn: { alignSelf: 'flex-start', paddingHorizontal: space.lg, paddingVertical: space.md, borderRadius: radius.pill, marginTop: space.sm },
  bento: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  tile: { flexGrow: 1, flexBasis: '28%', minHeight: 88, justifyContent: 'space-between' },
  tileBig: { flexBasis: '100%', flexDirection: 'row', alignItems: 'center', minHeight: 64 },
});
