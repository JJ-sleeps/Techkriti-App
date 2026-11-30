// Real backend: same Firebase project + named DB `techkriti27` as techkriti.org.
// Writes are the same batched writes the website does, so the rules validate both clients.
// Only loaded in native builds when EXPO_PUBLIC_BACKEND=firebase (see index.native.ts).

import { getApp } from '@react-native-firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signOut as fbSignOut,
} from '@react-native-firebase/auth';
import {
  arrayUnion,
  collection,
  doc,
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
import { GoogleSignin } from '@react-native-google-signin/google-signin';

import { countsAsEntry, makeTeamCode, makeTkId, normalizePhone, registrationId } from '@/lib/registrations';
import type { Announcement, Crowd, Payment, Registration, SlotLive, Team, UserProfile } from '@/types';
import { COL } from '../collections';
import type { Backend } from './types';

const DB_ID = process.env.EXPO_PUBLIC_FIREBASE_DATABASE_ID ?? 'techkriti27';
const db = getFirestore(getApp(), DB_ID);
const auth = getAuth();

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

  onAuth: (cb) =>
    onAuthStateChanged(auth, (u) =>
      cb(u ? { uid: u.uid, email: (u.email ?? '').toLowerCase(), name: u.displayName ?? '', photoURL: u.photoURL ?? undefined } : null),
    ),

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
};
