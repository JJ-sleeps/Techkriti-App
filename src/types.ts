// Domain types. Firestore shapes mirror the `techkriti27` rules (see docs/PLAN.md §4.1).

export type EventKind = 'competition' | 'hackathon' | 'workshop' | 'summit' | 'pronite' | 'exhibition';

/** Something you can register for. `id` = `${kind}:${key}` (same as the website's CATALOG). */
export type CatalogItem = {
  id: string;
  kind: EventKind;
  key: string;
  name: string;
  group?: 'Technical' | 'Entrepreneurial' | 'Misc';
  category: string;
  line: string;
  description: string;
  prize?: string;
  team: { min: number; max: number };
  accent?: string;
  rules?: string[];
  psUrl?: string;
  contacts?: { name: string; phone: string }[];
  /** e.g. Robowars 8/15/30 kg: each class registers separately as `${id}:${classKey}`. */
  types?: { classKey: string; name: string }[];
  open: boolean;
};

export type SlotStatus = 'on_time' | 'delayed' | 'venue_changed' | 'live' | 'ended' | 'cancelled';

export type ScheduleSlot = {
  id: string;
  title: string;
  kind: EventKind | 'talk';
  /** catalog id, if this slot belongs to something registrable */
  eventId?: string;
  round?: string;
  day: 1 | 2 | 3 | 4;
  start: string; // ISO with +05:30
  end: string;
  venueId: string;
};

/** Live overrides written by admins to `schedule/_live` (one doc → one read per update). */
export type SlotLive = {
  status: SlotStatus;
  delayMin?: number;
  newVenueId?: string;
  // Context for the onScheduleChange push (server has no copy of the bundled schedule).
  title?: string;
  eventKey?: string;
  day?: number;
};

export type PoiType =
  | 'venue'
  | 'eatery'
  | 'atm'
  | 'medical'
  | 'washroom'
  | 'water'
  | 'helpdesk'
  | 'parking'
  | 'gate'
  | 'hall'
  | 'shuttle';

export type Crowd = 'green' | 'yellow' | 'red';

export type Poi = {
  id: string;
  name: string;
  type: PoiType;
  lat: number;
  lng: number;
  aliases?: string[];
  timings?: string;
  menu?: string[];
  price?: string;
  note?: string;
};

export type Announcement = {
  id: string;
  title: string;
  body: string;
  type: 'ALERT' | 'INFO';
  pinned: boolean;
  createdAt: number;
  link?: string;
};

export type StaffRole = 'superadmin' | 'admin' | 'volunteer';

/** `role` comes from custom claims (admin: true / volunteer: true / superadmin: true). */
export type AuthUser = { uid: string; email: string; name: string; photoURL?: string; role?: StaffRole };

/** `config/app` doc: kill switches + emergency banner, realtime (Rev 2 §6). */
export type AppConfig = {
  emergencyBanner?: string | null;
  homeBanner?: string | null;
  minVersion?: string | null;
  features: Record<string, boolean>;
};

export type PassLookup = { uid: string; tkId: string; name: string; verified: boolean };

export type CheckinResult = { status: 'ok' | 'duplicate' | 'queued'; pass: PassLookup | null };

export type AdminStats = { users: number; registrations: number; verifiedPasses: number; checkinsToday: number };

/** `results/{eventKey}` — leaderboard and/or knockout matches, entered by admins. */
export type Match = { id: string; a: string; b: string; winner?: 'a' | 'b'; score?: string };
export type ResultDoc = {
  eventKey: string;
  /** e.g. "15 kg" for Robowars classes */
  label?: string;
  standings: { rank: number; name: string; score?: string }[];
  rounds: { name: string; matches: Match[] }[];
  final: boolean;
  updatedAt: number;
};

export type AuditEntry ={ id: string; who: string; action: string; target: string; at: number };

export type UserProfile = {
  uid: string;
  tkId: string;
  email: string;
  name: string;
  phone: string;
  college: string;
  city: string;
  year: string;
  gender?: string;
  entries: number;
  referredBy?: string;
};

export type NewProfileInput = Pick<UserProfile, 'name' | 'phone' | 'college' | 'city' | 'year'> & {
  gender?: string;
  referredBy?: string;
};

export type RegistrationStatus = 'pending' | 'confirmed' | 'cancelled';

export type Registration = {
  id: string; // `${uid}_${eventId}`
  uid: string;
  eventId: string;
  mode: 'individual' | 'team';
  teamId: string | null;
  status: RegistrationStatus;
  createdAt: number;
};

export type Team = {
  code: string;
  eventId: string;
  name: string;
  leaderUid: string;
  maxSize: number;
  members: string[];
  names: string[];
};

export type Payment = {
  uid: string;
  reference: string;
  amount: number;
  paidOn: string;
  status: 'submitted' | 'verified' | 'rejected';
  reason?: string;
};
