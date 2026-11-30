import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

type Prefs = {
  theme: 'system' | 'dark' | 'light';
  introSeen: boolean;
  guest: boolean;
  starred: string[]; // schedule slot ids → My Timeline
  reminders: boolean;
  setTheme: (t: Prefs['theme']) => void;
  setIntroSeen: () => void;
  setGuest: (g: boolean) => void;
  toggleStar: (slotId: string) => void;
  setReminders: (on: boolean) => void;
};

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      theme: 'system',
      introSeen: false,
      guest: false,
      starred: [],
      reminders: true,
      setTheme: (theme) => set({ theme }),
      setIntroSeen: () => set({ introSeen: true }),
      setGuest: (guest) => set({ guest }),
      toggleStar: (id) =>
        set((s) => ({
          starred: s.starred.includes(id) ? s.starred.filter((x) => x !== id) : [...s.starred, id],
        })),
      setReminders: (reminders) => set({ reminders }),
    }),
    {
      name: 'tk27-prefs',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ theme, introSeen, guest, starred, reminders }) => ({
        theme,
        introSeen,
        guest,
        starred,
        reminders,
      }),
    },
  ),
);
