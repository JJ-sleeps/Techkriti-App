// Real backend: same Firebase project + named DB `techkriti27` as techkriti.org.
// Writes are the same batched writes the website does, so the rules validate both clients.
// Only loaded in native builds when EXPO_PUBLIC_BACKEND=firebase (see index.native.ts).

import { getApp } from '@react-native-firebase/app';
import {
  getAuth,
  getIdTokenResult,
  GoogleAuthProvider,
  onIdTokenChanged,
  signInWithCredential,
  signInWithCustomToken,
  signOut as fbSignOut,
} from '@react-native-firebase/auth';
import {
  arrayUnion,
  collection,
  deleteField,
  doc,
  getCountFromServer,
  getDoc,
  getFirestore,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from '@react-native-firebase/firestore';
import { getFunctions, httpsCallable } from '@react-native-firebase/functions';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';

import { countsAsEntry, makeTeamCode, makeTkId, normalizePhone, registrationId } from '@/lib/registrations';
import type {
  Announcement,
  AppConfig,
  AuditEntry,
  Crowd,
  PassLookup,
  Payment,
  Registration,
  ResultDoc,
  SlotLive,
  StaffRole,
  Team,
  UserProfile,
} from '@/types';
import { COL } from '../collections';
import type { Backend } from './types';

const DB_ID = process.env.EXPO_PUBLIC_FIREBASE_DATABASE_ID ?? 'techkriti27';
const db = getFirestore(getApp(), DB_ID);
const auth = getAuth();
const fns = getFunctions(getApp(), 'asia-south1');

GoogleSignin.configure({ webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID });

type TsLike = { toMillis?: () => number } | number | null | undefined;
const ms = (v: TsLike) => (typeof v === 'number' ? v : (v?.toMillis?.() ?? Date.now()));

function regFields(me: UserProfile, eventId: string, teamId: string | null, passVerified: boolean) {
  return {
    uid: me.uid,
    eventId,
    mode: teamId ? 'team' : 'individual',
    teamId,
    status: passVerified ? 'confirmed' : 'pending',
    createdAt: serverTimestamp(),
  };
}

export const firebaseBackend: Backend = {
  kind: 'firebase',

  // onIdTokenChanged (not onAuthStateChanged) so role claims refresh after admin login.
  onAuth: (cb) =>
    onIdTokenChanged(auth, async (u) => {
      if (!u) return cb(null);
      let role: StaffRole | undefined;
      try {
        const { claims } = await getIdTokenResult(u);
        role = claims.superadmin ? 'superadmin' : claims.admin ? 'admin' : claims.volunteer ? 'volunteer' : undefined;
      } catch {
        // offline cold start: claims unknown → treat as participant until the token refreshes
      }
      cb({ uid: u.uid, email: (u.email ?? '').toLowerCase(), name: u.displayName ?? '', photoURL: u.photoURL ?? undefined, role });
    }),

  async signInWithGoogle() {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const res = await GoogleSignin.signIn();
    if (res.type !== 'success') return; // user cancelled
    const idToken = res.data.idToken;
    if (!idToken) throw new Error('Google did not return an ID token. Check webClientId / SHA keys.');
    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  },

  async signOut() {
    await GoogleSignin.signOut().catch(() => {});
    await fbSignOut(auth);
  },

  watchProfile: (uid, cb) =>
    onSnapshot(doc(db, COL.users, uid), (s) => cb(s.exists() ? ({ uid, ...s.data() } as UserProfile) : null)),

  async createProfile(user, input) {
    const data: Record<string, unknown> = {
      tkId: makeTkId(),
      email: user.email.toLowerCase(),
      name: input.name.trim(),
      phone: normalizePhone(input.phone),
      college: input.college.trim(),
      city: input.city.trim(),
      year: input.year,
      entries: 0,
      createdAt: serverTimestamp(),
    };
    if (input.gender) data.gender = input.gender;
    if (input.referredBy?.trim()) data.referredBy = input.referredBy.trim().toUpperCase();
    await setDoc(doc(db, COL.users, user.uid), data);
  },

  watchRegistrations: (uid, cb) =>
    onSnapshot(query(collection(db, COL.registrations), where('uid', '==', uid)), (s) =>
      cb(s.docs.map((d) => ({ ...(d.data() as Registration), id: d.id, createdAt: ms(d.data().createdAt) }))),
    ),

  watchPayment: (uid, cb) =>
    onSnapshot(doc(db, COL.payments, uid), (s) => cb(s.exists() ? (s.data() as Payment) : null)),

  watchTeam: (code, cb) =>
    onSnapshot(doc(db, COL.teams, code), (s) => cb(s.exists() ? ({ ...(s.data() as Team), code }) : null)),

  async registerIndividual(me, eventId, passVerified) {
    const b = writeBatch(db);
    b.set(doc(db, COL.registrations, registrationId(me.uid, eventId)), regFields(me, eventId, null, passVerified));
    if (countsAsEntry(eventId)) b.update(doc(db, COL.users, me.uid), { entries: increment(1) });
    await b.commit();
  },

  async createTeam(me, eventId, teamName, maxSize, passVerified) {
    const code = makeTeamCode(); // collision → rules reject the create; caller retries
    const b = writeBatch(db);
    b.set(doc(db, COL.teams, code), {
      eventId,
      name: teamName.trim(),
      leaderUid: me.uid,
      maxSize,
      members: [me.uid],
      names: [me.name],
      createdAt: serverTimestamp(),
    });
    b.set(doc(db, COL.registrations, registrationId(me.uid, eventId)), regFields(me, eventId, code, passVerified));
    if (countsAsEntry(eventId)) b.update(doc(db, COL.users, me.uid), { entries: increment(1) });
    await b.commit();
    return code;
  },

  async joinTeam(me, code, eventId, passVerified) {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, COL.teams, code);
      const snap = await tx.get(ref);
      if (!snap.exists()) throw Object.assign(new Error('not-found'), { code: 'not-found' });
      const t = snap.data() as Team;
      if (t.eventId !== eventId) throw new Error('WRONG_EVENT');
      if (t.members.includes(me.uid)) throw new Error('ALREADY');
      if (t.members.length >= t.maxSize) throw new Error('TEAM_FULL');
      tx.update(ref, { members: arrayUnion(me.uid), names: arrayUnion(me.name) });
      tx.set(doc(db, COL.registrations, registrationId(me.uid, eventId)), regFields(me, eventId, code, passVerified));
      if (countsAsEntry(eventId)) tx.update(doc(db, COL.users, me.uid), { entries: increment(1) });
    });
  },

  watchAnnouncements: (cb) =>
    onSnapshot(query(collection(db, COL.announcements), orderBy('createdAt', 'desc'), limit(30)), (s) =>
      cb(
        s.docs
          .map((d) => ({ ...(d.data() as Announcement), id: d.id, createdAt: ms(d.data().createdAt) }))
          .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt),
      ),
    ),

  // One doc for all live overrides → 1 read per update for every user.
  watchScheduleLive: (cb) =>
    onSnapshot(doc(db, COL.schedule, '_live'), (s) => cb(((s.exists() && s.data()?.slots) || {}) as Record<string, SlotLive>)),

  watchCrowd: (cb) =>
    onSnapshot(collection(db, COL.pois), (s) => {
      const m: Record<string, Crowd> = {};
      s.docs.forEach((d) => {
        const crowd = d.data().crowd as Crowd | undefined;
        if (crowd) m[d.id] = crowd;
      });
      cb(m);
    }),

  watchConfig: (cb) =>
    onSnapshot(doc(db, COL.config, 'app'), (s) => cb({ features: {}, ...((s.exists() && s.data()) || {}) } as AppConfig)),

  async savePushToken(token, topics, uid) {
    // Keyed by token so guests get "all" pushes too; onFcmTokenWrite syncs topic subscriptions.
    await setDoc(doc(db, COL.fcmTokens, token), { uid, topics, platform: Platform.OS, updatedAt: serverTimestamp() });
  },

  // ── staff ──────────────────────────────────────────────────────
  async adminLogin(username, password) {
    // TODO(website repo): confirm siteAdminLogin's request/response shape.
    const call = httpsCallable<{ username: string; password: string }, { token: string }>(fns, 'siteAdminLogin');
    const { data } = await call({ username: username.trim(), password });
    await signInWithCustomToken(auth, data.token);
  },

  async postAnnouncement(a) {
    const b = writeBatch(db);
    const ref = doc(collection(db, COL.announcements));
    b.set(ref, {
      title: a.title.trim(),
      body: a.body.trim(),
      type: a.type,
      pinned: a.pinned,
      ...(a.link ? { link: a.link } : {}),
      createdAt: serverTimestamp(),
    });
    auditInBatch(b, a.pushTopic ? `announce + push (${a.pushTopic})` : 'announce', a.title);
    await b.commit();
    if (a.pushTopic) {
      // Server enforces admin claim + 1 global push / 10 min.
      await httpsCallable(fns, 'sendPush')({ topic: a.pushTopic, title: a.title, body: a.body, announcementId: ref.id });
    }
  },

  async deleteAnnouncement(id) {
    const b = writeBatch(db);
    b.delete(doc(db, COL.announcements, id));
    auditInBatch(b, 'delete announcement', id);
    await b.commit();
  },

  async setSlotLive(slotId, live) {
    const b = writeBatch(db);
    const ref = doc(db, COL.schedule, '_live');
    // JSON round-trip drops undefined fields, which Firestore rejects.
    if (live) b.set(ref, { slots: { [slotId]: JSON.parse(JSON.stringify(live)) }, updatedAt: serverTimestamp() }, { merge: true });
    else b.update(ref, { [`slots.${slotId}`]: deleteField(), updatedAt: serverTimestamp() });
    auditInBatch(b, `schedule ${live ? live.status + (live.delayMin ? ` +${live.delayMin}m` : '') : 'reset'}`, slotId);
    await b.commit(); // onScheduleChange trigger pushes to that event's registrants
  },

  async setCrowd(poiId, crowd) {
    const b = writeBatch(db);
    b.update(doc(db, COL.pois, poiId), { crowd, crowdAt: serverTimestamp() });
    auditInBatch(b, `crowd ${crowd}`, poiId);
    await b.commit();
  },

  async setEmergencyBanner(text) {
    const b = writeBatch(db);
    b.set(doc(db, COL.config, 'app'), { emergencyBanner: text }, { merge: true });
    auditInBatch(b, text ? 'emergency banner on' : 'emergency banner off', text ?? '');
    await b.commit();
  },

  async lookupPass(tkId) {
    const s = await getDoc(doc(db, COL.passIndex, tkId.trim().toUpperCase()));
    return s.exists() ? (s.data() as PassLookup) : null;
  },

  async checkin(tkId, gate) {
    const k = tkId.trim().toUpperCase();
    const day = new Date().toISOString().slice(0, 10);
    const ref = doc(db, COL.checkins, `${k}_${gate}_${day}`);
    let pass: PassLookup | null = null;
    try {
      pass = await firebaseBackend.lookupPass(k);
      if (!pass) return { status: 'ok', pass: null };
      if ((await getDoc(ref)).exists()) return { status: 'duplicate', pass };
    } catch {
      // Offline: Firestore queues the write and syncs later. Never show a fake ✅.
      void setDoc(ref, { tkId: k, gate, day, by: auth.currentUser?.uid ?? null, at: serverTimestamp(), offline: true });
      return { status: 'queued', pass: null };
    }
    await setDoc(ref, { tkId: k, uid: pass.uid, gate, day, by: auth.currentUser?.uid ?? null, at: serverTimestamp() });
    return { status: 'ok', pass };
  },

  async getStats() {
    const day = new Date().toISOString().slice(0, 10);
    const [users, regs, passes, checkins] = await Promise.all([
      getCountFromServer(collection(db, COL.users)),
      getCountFromServer(collection(db, COL.registrations)),
      getCountFromServer(query(collection(db, COL.payments), where('status', '==', 'verified'))),
      getCountFromServer(query(collection(db, COL.checkins), where('day', '==', day))),
    ]);
    return {
      users: users.data().count,
      registrations: regs.data().count,
      verifiedPasses: passes.data().count,
      checkinsToday: checkins.data().count,
    };
  },

  watchAudit: (cb) =>
    onSnapshot(query(collection(db, COL.auditLog), orderBy('at', 'desc'), limit(50)), (s) =>
      cb(s.docs.map((d) => ({ ...(d.data() as AuditEntry), id: d.id, at: ms(d.data().at) }))),
    ),

  watchResults: (cb) =>
    onSnapshot(collection(db, COL.results), (s) => {
      const out: Record<string, ResultDoc> = {};
      s.docs.forEach((d) => (out[d.id] = { ...(d.data() as ResultDoc), updatedAt: ms(d.data().updatedAt) }));
      cb(out);
    }),

  async saveResult(id, r, notify) {
    const b = writeBatch(db);
    b.set(doc(db, COL.results, id), { ...JSON.parse(JSON.stringify(r)), updatedAt: serverTimestamp() });
    auditInBatch(b, `results ${r.final ? 'final' : 'update'}${notify ? ' + push' : ''}`, id);
    await b.commit();
    if (notify) {
      await httpsCallable(fns, 'sendPush')({
        topic: `event_${r.eventKey}`,
        title: r.final ? 'Final results are out' : 'Results updated',
        body: `${r.label ? r.label + ': ' : ''}tap to see the standings.`,
      });
    }
  },

  async setRole(email, role) {
    await httpsCallable(fns, 'setRole')({ email, role });
  },

  async issuePassToken() {
    const { data } = await httpsCallable<unknown, { qr: string; verified: boolean }>(fns, 'issuePassToken')({});
    return data;
  },
};

type Batch = ReturnType<typeof writeBatch>;
function auditInBatch(b: Batch, action: string, target: string) {
  b.set(doc(collection(db, COL.auditLog)), {
    who: auth.currentUser?.email ?? auth.currentUser?.uid ?? '?',
    uid: auth.currentUser?.uid ?? null,
    action,
    target,
    at: serverTimestamp(),
  });
}
