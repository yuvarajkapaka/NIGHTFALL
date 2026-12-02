// Sound manager (Howler). All effects are original, synthesized by
// scripts/gen-sounds.mjs into /public/sounds. Mute state persists via prefs.
import { Howl, Howler } from 'howler';
import { usePrefs } from '../store/usePrefs';

export type Sfx =
  | 'click'
  | 'whoosh'
  | 'flip'
  | 'reveal'
  | 'stamp'
  | 'heartbeat'
  | 'drumroll'
  | 'gong'
  | 'slash'
  | 'shimmer'
  | 'tick'
  | 'win'
  | 'lose'
  | 'select';
export type Ambience = 'night' | 'day' | null;

const VOLUME: Partial<Record<Sfx, number>> = { click: 0.35, tick: 0.3, select: 0.45, heartbeat: 0.7, whoosh: 0.5 };
const cache = new Map<string, Howl>();

function howl(name: string, loop = false): Howl {
  let h = cache.get(name);
  if (!h) {
    h = new Howl({ src: [`/sounds/${name}.wav`], loop, preload: true, volume: 1 });
    cache.set(name, h);
  }
  return h;
}

export function play(name: Sfx, rate = 1) {
  if (!usePrefs.getState().soundOn) return;
  const h = howl(name);
  const id = h.play();
  h.volume(VOLUME[name] ?? 0.6, id);
  if (rate !== 1) h.rate(rate, id);
}

let current: { name: Ambience; howl: Howl | null } = { name: null, howl: null };

/** Crossfade looping ambience (owls & crickets at night, birds by day). */
export function setAmbience(name: Ambience, fadeMs = 2500) {
  if (current.name === name) return;
  const prev = current.howl;
  if (prev) {
    prev.fade(prev.volume(), 0, fadeMs);
    setTimeout(() => prev.stop(), fadeMs + 50);
  }
  if (!name) {
    current = { name: null, howl: null };
    return;
  }
  const next = howl(`ambience-${name}`, true);
  next.volume(0);
  next.play();
  next.fade(0, name === 'night' ? 0.35 : 0.25, fadeMs);
  current = { name, howl: next };
}

/** Sync Howler's global mute with the persisted preference. */
export function initSound() {
  const apply = (on: boolean) => Howler.mute(!on);
  apply(usePrefs.getState().soundOn);
  usePrefs.subscribe((s) => apply(s.soundOn));
}
