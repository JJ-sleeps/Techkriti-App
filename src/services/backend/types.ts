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

export type Unsub = () => void;

/**
 * Everything the app needs from the server. Screens only talk to this.
 * `firebase.ts` = real (@react-native-firebase, techkriti27 DB), `demo.ts` = local seed data.
 */
export interface Backend {
  kind: 'demo' | 'firebase';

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
}
