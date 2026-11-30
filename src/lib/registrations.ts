// Pure registration helpers shared by every backend.
// Ported from the rules schema in docs/PLAN.md §4.1. When the website repo is
// available, diff against its src/lib/registrations.ts (formats + messages must match).

import * as Crypto from 'expo-crypto';

import type { CatalogItem, NewProfileInput } from '@/types';

const ALNUM = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

function randomCode(len: number) {
  const bytes = Crypto.getRandomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += ALNUM[bytes[i] % ALNUM.length];
  return out;
}

/** `TK27-XXXXXX` (generated client-side, same as the website). */
export const makeTkId = () => `TK27-${randomCode(6)}`;
/** Team join code: 6 chars `[A-Z0-9]`. */
export const makeTeamCode = () => randomCode(6);

export const TEAM_CODE_RE = /^[A-Z0-9]{6}$/;
export const PHONE_RE = /^[6-9]\d{9}$/;
export const REFERRAL_RE = /^CA-[A-Z0-9]+$/;

/** Registrable id for an item, including a class such as Robowars 15 kg. */
export const eventIdFor = (item: CatalogItem, classKey?: string) => (classKey ? `${item.id}:${classKey}` : item.id);

/** Registrations of these kinds increment `users.entries` in the same batch. */
export const countsAsEntry = (eventId: string) => eventId.startsWith('competition:') || eventId.startsWith('hackathon:');

export const registrationId = (uid: string, eventId: string) => `${uid}_${eventId}`;

export function validateProfile(p: NewProfileInput): string | null {
  if (p.name.trim().length < 2) return 'Enter your full name.';
  if (!PHONE_RE.test(p.phone.replace(/\D/g, '').slice(-10))) return 'Enter a valid 10-digit mobile number.';
  if (p.college.trim().length < 2) return 'Enter your college.';
  if (p.city.trim().length < 2) return 'Enter your city.';
  if (!p.year) return 'Pick your year of study.';
  if (p.referredBy && !REFERRAL_RE.test(p.referredBy.trim().toUpperCase())) return 'Referral codes look like CA-XXXX.';
  return null;
}

export function normalizePhone(phone: string) {
  return phone.replace(/\D/g, '').slice(-10);
}

/** Turn Firebase / rule errors into something a participant can act on. */
export function friendlyError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  const msg = (e as { message?: string })?.message ?? String(e);
  if (code.includes('permission-denied'))
    return 'That action isn’t allowed. You may already be registered, or registration is closed.';
  if (code.includes('already-exists')) return 'You’re already registered for this.';
  if (code.includes('not-found')) return 'Team code not found. Check it with your team leader.';
  if (code.includes('unavailable') || code.includes('network'))
    return 'You’re offline. We’ll keep your data; try again when you have signal.';
  if (msg.startsWith('TEAM_FULL')) return 'This team is full.';
  if (msg.startsWith('WRONG_EVENT')) return 'This code belongs to a different competition.';
  if (msg.startsWith('ALREADY')) return 'You’re already registered for this.';
  return msg || 'Something went wrong. Please try again.';
}
