// The selectable background scenes (Noir city is the default). Pure data so Settings can list them
// without pulling in the scene code.

export type BackgroundId = 'noir' | 'village' | 'forest' | 'gothic' | 'smoke';

export interface BackgroundInfo {
  id: BackgroundId;
  name: string;
  blurb: string;
  /** Small preview for the picker. */
  swatch: string;
  skies: { night: string; day: string };
  /** Browser UI colour (address bar on phones). */
  themeColor: { night: string; day: string };
}

export const BACKGROUNDS: BackgroundInfo[] = [
  {
    id: 'noir',
    name: 'Noir city',
    blurb: 'Rain, neon and a street lamp',
    swatch: 'linear-gradient(90deg, transparent 66%, #ff3355 66% 70%, transparent 70%) 0 100% / 100% 50% no-repeat, radial-gradient(circle at 30% 62%, #ffcf7a 0 3px, rgb(255 207 122 / 0.35) 4px 12px, transparent 13px), repeating-linear-gradient(105deg, rgb(200 215 235 / 0.18) 0 1px, transparent 1px 7px), linear-gradient(180deg, #05080d 0%, #142233 50%, #04060a 51%)',
    skies: {
      night: 'linear-gradient(180deg, #04070c 0%, #0a1420 45%, #12202e 72%, #06080c 100%)',
      day: 'linear-gradient(180deg, #ddd2bf 0%, #c9b9a0 55%, #ad9c83 100%)',
    },
    themeColor: { night: '#04070c', day: '#ddd2bf' },
  },
  {
    id: 'village',
    name: 'Village',
    blurb: 'Stars, moon and rooftops',
    swatch: 'radial-gradient(circle at 78% 32%, #f3e6bd 0 7px, rgb(233 216 166 / 0.25) 8px 14px, transparent 15px), linear-gradient(180deg, #0B0B1A 0%, #1c1c40 64%, #03030a 65%)',
    skies: {
      night: 'linear-gradient(180deg, #0B0B1A 0%, #090916 55%, #05050C 100%)',
      day: 'linear-gradient(180deg, #F4A261 0%, #EE8959 50%, #E76F51 100%)',
    },
    themeColor: { night: '#0B0B1A', day: '#F4A261' },
  },
  {
    id: 'forest',
    name: 'Pine forest',
    blurb: 'Mist, fireflies, passing clouds',
    swatch: 'radial-gradient(circle at 30% 70%, #d8ff7a 0 2px, transparent 3px), radial-gradient(circle at 68% 80%, #d8ff7a 0 2px, transparent 3px), conic-gradient(from 160deg at 25% 35%, transparent 0 40deg, #0f2a2a 40deg 80deg, transparent 80deg) 0 0 / 34% 100%, linear-gradient(180deg, #040b10 0%, #0a1d1c 55%, #020806 75%)',
    skies: {
      night: 'linear-gradient(180deg, #030a0f 0%, #08181b 50%, #0a1d19 75%, #040a07 100%)',
      day: 'linear-gradient(180deg, #ece8c6 0%, #d3daad 45%, #aec28d 100%)',
    },
    themeColor: { night: '#030a0f', day: '#ece8c6' },
  },
  {
    id: 'gothic',
    name: 'Gothic',
    blurb: 'Blood moon, bats, a clock tower',
    swatch: 'linear-gradient(#07050b, #07050b) 50% 100% / 8px 60% no-repeat, radial-gradient(circle at 50% 82%, #e08a57 0 15px, #9c3420 16px 22px, transparent 23px), linear-gradient(180deg, #0d0a16, #1a1326)',
    skies: {
      night: 'linear-gradient(180deg, #0c0914 0%, #181224 50%, #120d1a 80%, #07050b 100%)',
      day: 'linear-gradient(180deg, #dcdee3 0%, #c4c8d0 50%, #a9aeb9 100%)',
    },
    themeColor: { night: '#0c0914', day: '#dcdee3' },
  },
  {
    id: 'smoke',
    name: 'Smoke',
    blurb: 'Abstract drifting smoke',
    swatch: 'radial-gradient(50% 60% at 30% 40%, #d62839aa, transparent 70%), radial-gradient(50% 60% at 70% 60%, #5b2a8caa, transparent 70%), #06040a',
    skies: {
      night: 'radial-gradient(120% 90% at 50% 40%, #0d0812 0%, #06040a 70%, #030205 100%)',
      day: 'radial-gradient(120% 90% at 50% 30%, #fff3dc 0%, #f8d9a6 55%, #eeb879 100%)',
    },
    themeColor: { night: '#06040a', day: '#fff3dc' },
  },
];

export const isBackgroundId = (v: unknown): v is BackgroundId => BACKGROUNDS.some((b) => b.id === v);

export const backgroundInfo = (id: BackgroundId): BackgroundInfo => BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0];
