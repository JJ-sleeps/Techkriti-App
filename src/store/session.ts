import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { backend } from '@/services/backend';
import type {
  Announcement,
  AppConfig,
  AuthUser,
  Crowd,
  Payment,
  Registration,
  ResultDoc,
  SlotLive,
  UserProfile,
} from '@/types';

type Session = {
  authReady: boolean;
  user: AuthUser | null;
  /** undefined = still loading, null = signed in but no users/{uid} doc yet (→ onboarding form) */
  profile: UserProfile | null | undefined;
  registrations: Registration[];
  payment: Payment | null;
  announcements: Announcement[];
  live: Record<string, SlotLive>;
  crowd: Record<string, Crowd>;
  config: AppConfig;
  results: Record<string, ResultDoc>;
  /** Signed pass QR (cached so the pass works offline). */
  passQr: { uid: string; qr: string } | null;
};

// Persisted so a cold start with no network still shows the last known state.
export const useSession = create<Session>()(
  persist(
    () =>
      ({
        authReady: false,
        user: null,
        profile: undefined,
        registrations: [],
        payment: null,
        announcements: [],
        live: {},
        crowd: {},
        config: { features: {} },
        results: {},
        passQr: null,
      }) as Session,
    {
      name: 'tk27-session',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ authReady: _a, user: _u, ...rest }) => rest,
    },
  ),
);

export const passVerified = (s: Session) => s.payment?.status === 'verified';
export const isStaff = (s: Session) => !!s.user?.role;
export const isAdmin = (s: Session) => s.user?.role === 'admin' || s.user?.role === 'superadmin';

/** Wire backend listeners into the store. Mount once at the root. */
export function useBackendSync() {
  const uid = useSession((s) => s.user?.uid);

  useEffect(() => {
    const set = useSession.setState;
    const subs = [
      backend.onAuth((user) => {
        // Keep the cached profile for the same account (offline cold start); clear it otherwise.
        const cached = useSession.getState().profile;
        if (cached?.uid !== user?.uid) set({ profile: user ? undefined : null, registrations: [], payment: null });
        set({ user, authReady: true });
      }),
      backend.watchAnnouncements((announcements) => set({ announcements })),
      backend.watchScheduleLive((live) => set({ live })),
      backend.watchCrowd((crowd) => set({ crowd })),
      backend.watchConfig((config) => set({ config })),
      backend.watchResults((results) => set({ results })),
    ];
    return () => subs.forEach((u) => u());
  }, []);

  useEffect(() => {
    if (!uid) return;
    const set = useSession.setState;
    const subs = [
      backend.watchProfile(uid, (profile) => set({ profile })),
      backend.watchRegistrations(uid, (registrations) => set({ registrations })),
      backend.watchPayment(uid, (payment) => set({ payment })),
    ];
    return () => subs.forEach((u) => u());
  }, [uid]);
}
