import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface Prefs {
  soundOn: boolean;
  /** 'system' follows prefers-reduced-motion. */
  motion: 'system' | 'full' | 'reduced';
  haptics: boolean;
  lastName: string;
  set: (p: Partial<Omit<Prefs, 'set'>>) => void;
}

export const usePrefs = create<Prefs>()(
  persist(
    (set) => ({
      soundOn: true,
      motion: 'system',
      haptics: true,
      lastName: '',
      set: (p) => set(p),
    }),
    { name: 'nightfall:prefs' },
  ),
);
