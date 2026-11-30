// Local, in-memory backend so the whole app runs in the web preview / Expo Go
// before Firebase is configured. Mirrors the rules' behaviour closely enough to
// exercise every screen (team codes, entries counter, pass-gated confirmation).

import { now } from '@/lib/clock';
import { countsAsEntry, makeTeamCode, makeTkId, normalizePhone, registrationId } from '@/lib/registrations';
import type {
  Announcement,
  AuthUser,
  Crowd,
  NewProfileInput,
  Payment,
  Registration,
  SlotLive,
  Team,
  UserProfile,
} from '@/types';
import type { Backend } from './types';

type Listener = () => void;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l());
function watch<T>(get: () => T, cb: (v: T) => void) {
  const l = () => cb(get());
  listeners.add(l);
  setTimeout(l, 0); // async first value, like Firestore
  return () => void listeners.delete(l);
}
const delay = (ms = 350) => new Promise((r) => setTimeout(r, ms));
const err = (code: string, message = code) => Object.assign(new Error(message), { code });

const DEMO_USER: AuthUser = { uid: 'demo-uid', email: 'participant@example.com', name: 'Demo Participant' };

const db = {
  user: null as AuthUser | null,
  profiles: new Map<string, UserProfile>(),
  registrations: new Map<string, Registration>(),
  teams: new Map<string, Team>(),
  payments: new Map<string, Payment>([
    [DEMO_USER.uid, { uid: DEMO_USER.uid, reference: 'DU00000001', amount: 0, paidOn: '2027-02-10', status: 'verified' }],
  ]),
  announcements: [
    {
      id: 'a1',
      title: 'Robowars prelims delayed by 20 min',
      body: 'Arena safety check running long. New start 10:20.',
      type: 'ALERT',
      pinned: true,
      createdAt: now() - 25 * 60_000,
    },
    {
      id: 'a2',
      title: 'Pass desk moved',
      body: 'Festival Pass verification is now at the Help Desk next to LHC.',
      type: 'INFO',
      pinned: false,
      createdAt: now() - 90 * 60_000,
    },
    {
      id: 'a3',
      title: 'Free water at OAT',
      body: 'Refill points are open at the OAT entrance and SAC.',
      type: 'INFO',
      pinned: false,
      createdAt: now() - 4 * 3600_000,
    },
  ] as Announcement[],
  live: {
    'd2-rw-prelims': { status: 'delayed', delayMin: 20 },
    'd2-ai-summit': { status: 'venue_changed', newVenueId: 'lhc' },
  } as Record<string, SlotLive>,
  crowd: { 'food-sac': 'red', 'food-canteen': 'green', 'food-stalls': 'yellow' } as Record<string, Crowd>,
};

function addRegistration(me: UserProfile, eventId: string, teamId: string | null, passVerified: boolean) {
  const id = registrationId(me.uid, eventId);
  if (db.registrations.has(id)) throw err('already-exists', 'ALREADY');
  db.registrations.set(id, {
    id,
    uid: me.uid,
    eventId,
    mode: teamId ? 'team' : 'individual',
    teamId,
    status: passVerified ? 'confirmed' : 'pending',
    createdAt: now(),
  });
  if (countsAsEntry(eventId)) {
    const p = db.profiles.get(me.uid);
    if (p) db.profiles.set(me.uid, { ...p, entries: p.entries + 1 });
  }
}

export const demo: Backend = {
  kind: 'demo',

  onAuth: (cb) => watch(() => db.user, cb),
  async signInWithGoogle() {
    await delay();
    db.user = DEMO_USER;
    emit();
  },
  async signOut() {
    db.user = null;
    emit();
  },

  watchProfile: (uid, cb) => watch(() => db.profiles.get(uid) ?? null, cb),
  async createProfile(user, input: NewProfileInput) {
    await delay();
    db.profiles.set(user.uid, {
      uid: user.uid,
      tkId: makeTkId(),
      email: user.email.toLowerCase(),
      name: input.name.trim(),
      phone: normalizePhone(input.phone),
      college: input.college.trim(),
      city: input.city.trim(),
      year: input.year,
      gender: input.gender,
      referredBy: input.referredBy?.trim().toUpperCase() || undefined,
      entries: 0,
    });
    emit();
  },

  watchRegistrations: (uid, cb) => watch(() => [...db.registrations.values()].filter((r) => r.uid === uid), cb),
  watchPayment: (uid, cb) => watch(() => db.payments.get(uid) ?? null, cb),
  watchTeam: (code, cb) => watch(() => db.teams.get(code) ?? null, cb),

  async registerIndividual(me, eventId, passVerified) {
    await delay();
    addRegistration(me, eventId, null, passVerified);
    emit();
  },
  async createTeam(me, eventId, teamName, maxSize, passVerified) {
    await delay();
    let code = makeTeamCode();
    while (db.teams.has(code)) code = makeTeamCode();
    addRegistration(me, eventId, code, passVerified);
    db.teams.set(code, { code, eventId, name: teamName.trim(), leaderUid: me.uid, maxSize, members: [me.uid], names: [me.name] });
    emit();
    return code;
  },
  async joinTeam(me, code, eventId, passVerified) {
    await delay();
    const t = db.teams.get(code);
    if (!t) throw err('not-found');
    if (t.eventId !== eventId) throw err('failed-precondition', 'WRONG_EVENT');
    if (t.members.includes(me.uid)) throw err('already-exists', 'ALREADY');
    if (t.members.length >= t.maxSize) throw err('failed-precondition', 'TEAM_FULL');
    addRegistration(me, eventId, code, passVerified);
    db.teams.set(code, { ...t, members: [...t.members, me.uid], names: [...t.names, me.name] });
    emit();
  },

  watchAnnouncements: (cb) =>
    watch(
      () => [...db.announcements].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt),
      cb,
    ),
  watchScheduleLive: (cb) => watch(() => db.live, cb),
  watchCrowd: (cb) => watch(() => db.crowd, cb),
};
