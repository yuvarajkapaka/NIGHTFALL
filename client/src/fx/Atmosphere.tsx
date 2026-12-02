// The living background. The scene (village, noir city, pine forest, gothic,
// smoke) is a per-device preference; every scene has a night and a day look.
// Shared on top of every scene: the game-over winner skies, an edge vignette
// and the ghost tint for spectators. Switching scenes crossfades.
import { AnimatePresence, motion } from 'framer-motion';
import type { ComponentType } from 'react';
import type { Winner } from '@nightfall/shared';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { usePrefs } from '../store/usePrefs';
import { backgroundInfo, type BackgroundId } from './backgrounds';
import { ForestScene } from './scenes/ForestScene';
import { GothicScene } from './scenes/GothicScene';
import { NoirScene } from './scenes/NoirScene';
import type { SceneProps, TimeOfDay } from './scenes/shared';
import { SmokeScene } from './scenes/SmokeScene';
import { VillageScene } from './scenes/VillageScene';

export type { TimeOfDay };

const SCENES: Record<BackgroundId, ComponentType<SceneProps>> = {
  village: VillageScene,
  noir: NoirScene,
  forest: ForestScene,
  gothic: GothicScene,
  smoke: SmokeScene,
};

const WINNER_SKIES: Record<Winner, string> = {
  MAFIA: 'radial-gradient(120% 90% at 50% 20%, #7a0f1c 0%, #3a0710 55%, #12030a 100%)',
  VILLAGE: 'radial-gradient(120% 90% at 50% 20%, #fbe7b0 0%, #E9C46A 50%, #c98f3c 100%)',
  JESTER: 'radial-gradient(120% 90% at 50% 20%, #5b2a8c 0%, #2c1150 55%, #0e0620 100%)',
};

export function Atmosphere({ time, winner, ghost }: { time: TimeOfDay; winner: Winner | null; ghost: boolean }) {
  const reduced = useReducedMotion();
  const bg = usePrefs((s) => s.background);
  const info = backgroundInfo(bg);
  const Scene = SCENES[info.id];
  const fadeSky = { duration: reduced ? 0.2 : 1.8, ease: 'easeInOut' } as const;

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      <AnimatePresence initial={false}>
        <motion.div key={info.id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0.2 : 0.9 }}>
          <div className="absolute inset-0" style={{ background: info.skies.night }} />
          <motion.div className="absolute inset-0" style={{ background: info.skies.day }} initial={false} animate={{ opacity: time === 'day' ? 1 : 0 }} transition={fadeSky} />
          {(Object.keys(WINNER_SKIES) as Winner[]).map((w) => (
            <motion.div key={w} className="absolute inset-0" style={{ background: WINNER_SKIES[w] }} initial={false} animate={{ opacity: time === 'end' && winner === w ? 1 : 0 }} transition={fadeSky} />
          ))}
          <Scene time={time} reduced={reduced} />
        </motion.div>
      </AnimatePresence>
      {/* edge vignette */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(120% 90% at 50% 40%, transparent 55%, rgb(0 0 0 / 0.55) 100%)' }} />
      {/* ghost (spectator) tint */}
      <motion.div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgb(120 130 200 / 0.22), rgb(40 40 80 / 0.35))', backdropFilter: 'saturate(0.5)' }} initial={false} animate={{ opacity: ghost ? 1 : 0 }} transition={{ duration: 1.5 }} />
    </div>
  );
}
