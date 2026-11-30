// Native: Firebase in dev/production builds, demo data in Expo Go or until configured.
import { demo } from './demo';
import type { Backend } from './types';

export type { Backend } from './types';

export const backend: Backend =
  process.env.EXPO_PUBLIC_BACKEND === 'firebase'
    ? // Lazy so Expo Go never evaluates the native Firebase modules.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require('./firebase') as typeof import('./firebase')).firebaseBackend
    : demo;
