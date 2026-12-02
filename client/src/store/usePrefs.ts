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
      background: 'noir',
      set: (p) => set(p),
    }),
    {
      name: 'nightfall:prefs',
      // v1: Noir city became the default. Devices saved before that had
      // 'village' stored as the old default, so move them over once.
      version: 1,
      migrate: (saved, version) => {
        const s = saved as Partial<Prefs>;
        return (version < 1 ? { ...s, background: 'noir' } : s) as Prefs;
      },
    },
  ),
);
