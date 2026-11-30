// Local, in-memory backend so the whole app runs in the web preview / Expo Go
// before Firebase is configured. Mirrors the rules' behaviour closely enough to
// exercise every screen (team codes, entries counter, pass-gated confirmation).

import { now } from '@/lib/clock';
import { countsAsEntry, makeTeamCode, makeTkId, normalizePhone, registrationId } from '@/lib/registrations';
import type {
  Announcement,
  AppConfig,
  AuditEntry,
  AuthUser,
  PassLookup,
  ResultDoc,
  StaffRole,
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
  config: { emergencyBanner: null, features: { quest: false, wrapped: false } } as AppConfig,
  roles: new Map<string, 'admin' | 'volunteer'>(),
  results: {
    'robowars-15kg': {
      eventKey: 'robowars',
      label: '15 kg',
      standings: [],
      rounds: [
        {
          name: 'Prelims',
          matches: [
            { id: 'p1', a: 'Iron Kanpur', b: 'Bolt Brigade', winner: 'a', score: 'KO 1:42' },
            { id: 'p2', a: 'Torque Titans', b: 'Mech Mayhem', winner: 'b', score: 'Judges 2–1' },
            { id: 'p3', a: 'Spark Plug', b: 'Shredder', winner: 'b', score: 'KO 0:58' },
            { id: 'p4', a: 'Hammerhead', b: 'Gear Grinders' },
          ],
        },
        { name: 'Semifinals', matches: [{ id: 's1', a: 'Iron Kanpur', b: 'Mech Mayhem' }, { id: 's2', a: 'Shredder', b: 'TBD' }] },
      ],
      final: false,
      updatedAt: now() - 15 * 60_000,
    },
    codecraft: {
      eventKey: 'codecraft',
      label: 'Onsite round 1',
      standings: [
        { rank: 1, name: 'segfault_slayer', score: '7 / 8' },
        { rank: 2, name: 'dp_on_trees', score: '6 / 8' },
        { rank: 3, name: 'off_by_one', score: '6 / 8' },
        { rank: 4, name: 'kanpur_coder', score: '5 / 8' },
      ],
      rounds: [],
      final: true,
      updatedAt: now() - 3600_000,
    },
  } as Record<string, ResultDoc>,
  audit: [] as AuditEntry[],
  checkins: new Set<string>(),
  // Fake participants for the scanner (derived passIndex in production).
  passIndex: new Map<string, PassLookup>([
    ['TK27-DEMO01', { uid: 'p1', tkId: 'TK27-DEMO01', name: 'Aarav Sharma', verified: true }],
    ['TK27-DEMO02', { uid: 'p2', tkId: 'TK27-DEMO02', name: 'Diya Patel', verified: false }],
  ]),
};

// Demo organiser accounts (local demo only; production uses siteAdminLogin).
const DEMO_STAFF: Record<string, StaffRole> = { superadmin: 'superadmin', admin: 'admin', volunteer: 'volunteer' };
const DEMO_STAFF_PASSWORD = 'demo';

function audit(action: string, target: string) {
  db.audit.unshift({ id: String(db.audit.length + 1), who: db.user?.email ?? '?', action, target, at: now() });
}
function requireRole(...roles: StaffRole[]) {
  const role = db.user?.role;
  if (!role || (!roles.includes(role) && role !== 'superadmin')) throw err('permission-denied');
}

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
  watchConfig: (cb) => watch(() => db.config, cb),
  async savePushToken() {
    // demo: nothing to subscribe
  },

  async adminLogin(username, password) {
    await delay();
    const role = DEMO_STAFF[username.trim().toLowerCase()];
    if (!role || password !== DEMO_STAFF_PASSWORD) throw err('permission-denied', 'Wrong username or password.');
    db.user = { uid: `staff-${role}`, email: `${role}@techkriti.org`, name: `Demo ${role}`, role };
    emit();
  },
  async postAnnouncement(a) {
    requireRole('admin');
    await delay();
    const id = `a${Date.now()}`;
    db.announcements = [{ id, title: a.title, body: a.body, type: a.type, pinned: a.pinned, link: a.link, createdAt: now() }, ...db.announcements];
    audit(a.pushTopic ? `announce + push (${a.pushTopic})` : 'announce', a.title);
    emit();
  },
  async deleteAnnouncement(id) {
    requireRole('admin');
    const a = db.announcements.find((x) => x.id === id);
    db.announcements = db.announcements.filter((x) => x.id !== id);
    audit('delete announcement', a?.title ?? id);
    emit();
  },
  async setSlotLive(slotId, live) {
    requireRole('admin');
    const next = { ...db.live };
    if (live) next[slotId] = live;
    else delete next[slotId];
    db.live = next;
    audit(`schedule ${live ? live.status + (live.delayMin ? ` +${live.delayMin}m` : '') : 'reset'}`, slotId);
    emit();
  },
  async setCrowd(poiId, crowd) {
    requireRole('admin', 'volunteer');
    db.crowd = { ...db.crowd, [poiId]: crowd };
    audit(`crowd ${crowd}`, poiId);
    emit();
  },
  async setEmergencyBanner(text) {
    requireRole('admin');
    db.config = { ...db.config, emergencyBanner: text };
    audit(text ? 'emergency banner on' : 'emergency banner off', text ?? '');
    emit();
  },
  async lookupPass(tkId) {
    requireRole('admin', 'volunteer');
    await delay(150);
    const k = tkId.trim().toUpperCase();
    const fromIndex = db.passIndex.get(k);
    if (fromIndex) return fromIndex;
    const p = [...db.profiles.values()].find((x) => x.tkId === k);
    return p ? { uid: p.uid, tkId: p.tkId, name: p.name, verified: db.payments.get(p.uid)?.status === 'verified' } : null;
  },
  async checkin(tkId, gate) {
    const pass = await demo.lookupPass(tkId);
    if (!pass) return { status: 'ok', pass: null };
    const key = `${pass.tkId}|${gate}|${new Date(now()).toDateString()}`;
    if (db.checkins.has(key)) return { status: 'duplicate', pass };
    db.checkins.add(key);
    audit(`check-in @ ${gate}`, pass.tkId);
    emit();
    return { status: 'ok', pass };
  },
  async getStats() {
    await delay(200);
    return {
      users: db.profiles.size + 12840,
      registrations: db.registrations.size + 4312,
      verifiedPasses: 3876,
      checkinsToday: db.checkins.size + 1904,
    };
  },
  watchAudit: (cb) => watch(() => db.audit.slice(0, 50), cb),

  watchResults: (cb) => watch(() => db.results, cb),
  async saveResult(id, r, notify) {
    requireRole('admin');
    await delay(250);
    db.results = { ...db.results, [id]: { ...r, updatedAt: now() } };
    audit(`results ${r.final ? 'final' : 'update'}${notify ? ' + push' : ''}`, id);
    emit();
  },
  async setRole(email, role) {
    requireRole('superadmin');
    await delay();
    const e = email.trim().toLowerCase();
    if (role) db.roles.set(e, role);
    else db.roles.delete(e);
    audit(`role → ${role ?? 'none'}`, e);
    emit();
  },
  async issuePassToken() {
    const u = db.user;
    const p = u && db.profiles.get(u.uid);
    if (!u || !p) throw err('unauthenticated');
    // Demo: unsigned. Production signs with PASS_SECRET (functions/app.js).
    return { qr: `TK27|${p.tkId}|${u.uid}|demo-unsigned`, verified: db.payments.get(u.uid)?.status === 'verified' };
  },
};

/** Demo-only: role list for the superadmin Team screen. */
export const demoRoles = () => [...db.roles.entries()];
