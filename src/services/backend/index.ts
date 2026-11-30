// Web / preview: always the demo backend (React Native Firebase is native-only).
import { demo } from './demo';
import type { Backend } from './types';

export type { Backend } from './types';
export const backend: Backend = demo;
