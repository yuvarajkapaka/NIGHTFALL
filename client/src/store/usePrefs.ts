import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { BackgroundId } from '../fx/backgrounds';

interface Prefs {
  soundOn: boolean;
  /** 'system' follows prefers-reduced-motion. */
  motion: 'system' | 'full' | 'reduced';
  haptics: boolean;
  lastName: string;
  /** Background scene; per device, so every player can pick their own. */
  background: BackgroundId;
  set: (p: Partial<Omit<Prefs, 'set'>>) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      soundOn: true,
      motion: 'system',
      haptics: true,
      lastName: '',
      background: 'village',
      set: (p) => set(p),
    }),
    { name: 'nightfall:prefs' },
  ),
);
