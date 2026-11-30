import type {
  AdminStats,
  Announcement,
  AppConfig,
  AuditEntry,
  AuthUser,
  CheckinResult,
  Crowd,
  NewProfileInput,
  PassLookup,
  Payment,
  Registration,
  ResultDoc,
  SlotLive,
  Team,
  UserProfile,
} from '@/types';

export type Unsub = () => void;

export type NewAnnouncement = Pick<Announcement, 'title' | 'body' | 'type' | 'pinned' | 'link'> & {
  /** FCM topic: 'all' | 'day1'..'day4' | `event_${eventId}`; omit = no push */
  pushTopic?: string;
};

/**
 * Everything the app needs from the server. Screens only talk to this.
 * `firebase.ts` = real (@react-native-firebase, techkriti27 DB), `demo.ts` = local seed data.
 */
export interface Backend {
  kind: 'demo' | 'firebase';

  // ── participant ──────────────────────────────────────────────
  onAuth(cb: (u: AuthUser | null) => void): Unsub;
  signInWithGoogle(): Promise<void>;
  signOut(): Promise<void>;

  watchProfile(uid: string, cb: (p: UserProfile | null) => void): Unsub;
  createProfile(user: AuthUser, input: NewProfileInput): Promise<void>;

  watchRegistrations(uid: string, cb: (r: Registration[]) => void): Unsub;
  watchPayment(uid: string, cb: (p: Payment | null) => void): Unsub;
  watchTeam(code: string, cb: (t: Team | null) => void): Unsub;

  registerIndividual(me: UserProfile, eventId: string, passVerified: boolean): Promise<void>;
  /** Returns the new team code. */
  createTeam(me: UserProfile, eventId: string, teamName: string, maxSize: number, passVerified: boolean): Promise<string>;
  joinTeam(me: UserProfile, code: string, eventId: string, passVerified: boolean): Promise<void>;

  watchAnnouncements(cb: (a: Announcement[]) => void): Unsub;
  /** Admin overrides for schedule slots (delays, venue changes, live/ended). */
  watchScheduleLive(cb: (m: Record<string, SlotLive>) => void): Unsub;
  /** Food crowd meter, keyed by POI id. */
  watchCrowd(cb: (m: Record<string, Crowd>) => void): Unsub;
  watchConfig(cb: (c: AppConfig) => void): Unsub;
  /** Stores this device's FCM token + wanted topics; a function subscribes it server-side. */
  savePushToken(token: string, topics: string[], uid: string | null): Promise<void>;

  // ── staff (rules enforce roles; UI hides what you can't do) ──
  /** Same credentials as the website /admin (callable `siteAdminLogin`). */
  adminLogin(username: string, password: string): Promise<void>;
  postAnnouncement(a: NewAnnouncement): Promise<void>;
  deleteAnnouncement(id: string): Promise<void>;
  /** null clears the override (back to "on time"). */
  setSlotLive(slotId: string, live: SlotLive | null): Promise<void>;
  setCrowd(poiId: string, crowd: Crowd): Promise<void>;
  setEmergencyBanner(text: string | null): Promise<void>;
  lookupPass(tkId: string): Promise<PassLookup | null>;
  checkin(tkId: string, gate: string): Promise<CheckinResult>;
  getStats(): Promise<AdminStats>;
  watchAudit(cb: (a: AuditEntry[]) => void): Unsub;

  // ── results / roles / pass ──
  /** All result docs (small collection: one per competition/class). */
  watchResults(cb: (r: Record<string, ResultDoc>) => void): Unsub;
  /** `notify` pushes "results updated" to that event's topic. */
  saveResult(id: string, r: Omit<ResultDoc, 'updatedAt'>, notify: boolean): Promise<void>;
  /** Superadmin only (callable setRole). */
  setRole(email: string, role: 'admin' | 'volunteer' | null): Promise<void>;
  /** Signed QR payload for the signed-in user's pass (callable issuePassToken). */
  issuePassToken(): Promise<{ qr: string; verified: boolean }>;
}
