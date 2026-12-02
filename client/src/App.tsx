import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef } from 'react';
import { PHASE_LABEL, ROLE_INFO, type ActionKind, type Phase, type PlayerView } from '@nightfall/shared';
import { ConnectionBanner, LiveAnnouncer, Toasts } from './components/Overlays';
import { WakeScreen } from './components/WakeScreen';
import { Atmosphere, type TimeOfDay } from './fx/Atmosphere';
import { backgroundInfo } from './fx/backgrounds';
import { Cinematics } from './fx/Cinematics';
import { setAmbience } from './fx/sound';
import { useReducedMotion } from './hooks/useReducedMotion';
import { useWakeLock } from './hooks/useWakeLock';
import { haptic } from './lib/haptics';
import { instructionFor } from './lib/copy';
import { Dawn } from './screens/Dawn';
import { Day } from './screens/Day';
import { GameOver } from './screens/GameOver';
import { Landing } from './screens/Landing';
import { Lobby } from './screens/Lobby';
import { Night } from './screens/Night';
import { RoleReveal } from './screens/RoleReveal';
import { useGame } from './store/useGame';
import { usePrefs } from './store/usePrefs';

export function timeOfDay(phase: Phase | null): TimeOfDay {
  switch (phase) {
    case 'NIGHT_RESULTS':
    case 'DISCUSSION':
    case 'VOTING':
    case 'DEFENSE':
    case 'VOTE_RESULTS':
      return 'day';
    case 'GAME_OVER':
      return 'end';
    default:
      return 'night';
  }
}

function Screen({ view }: { view: PlayerView }) {
  switch (view.phase) {
    case 'LOBBY':
      return <Lobby view={view} />;
    case 'ROLE_REVEAL':
      return <RoleReveal view={view} />;
    case 'NIGHT':
      return <Night view={view} />;
    case 'NIGHT_RESULTS':
      return <Dawn view={view} />;
    case 'DISCUSSION':
    case 'VOTING':
    case 'DEFENSE':
    case 'VOTE_RESULTS':
      return <Day view={view} />;
    case 'GAME_OVER':
      return <GameOver view={view} />;
  }
}

const PREVIEW_TIME = ((t) => (t === 'day' || t === 'night' ? t : null))(new URLSearchParams(location.search).get('time'));

/** Action kinds that mean "you have a decision to make right now". */
const TURN_ACTIONS = new Set<ActionKind>(['KILL', 'SAVE', 'INVESTIGATE', 'VOTE']);

/** Skeleton shown while restoring a saved seat: never a blank screen. */
function RestoringSkeleton() {
  return (
    <div className="relative z-10 flex min-h-full flex-col items-center gap-6 px-6 pt-6" aria-busy="true" aria-label="Rejoining your game">
      <div className="flex w-full max-w-md justify-between">
        <div className="skeleton h-9 w-24 rounded-full" />
        <div className="skeleton h-9 w-24 rounded-full" />
      </div>
      <div className="skeleton h-8 w-56 rounded-lg" />
      <div className="relative mt-6 aspect-square w-full max-w-[min(100%,58vh,480px)]">
        {Array.from({ length: 8 }, (_, i) => {
          const a = (i / 8) * Math.PI * 2;
          return <div key={i} className="skeleton absolute h-14 w-14 rounded-full" style={{ left: `calc(50% + ${Math.cos(a) * 40}% - 28px)`, top: `calc(50% + ${Math.sin(a) * 40}% - 28px)` }} />;
        })}
      </div>
      <p className="text-sm text-ink/60">Returning to the village…</p>
    </div>
  );
}

export default function App() {
  const view = useGame((s) => s.view);
  const restoring = useGame((s) => s.restoring);
  const reduced = useReducedMotion();
  // ?time=day previews a background's daytime look on the landing page (demos).
  const time = !view && PREVIEW_TIME ? PREVIEW_TIME : timeOfDay(view?.phase ?? null);
  const ghost = !!view?.me.isSpectator;
  const background = usePrefs((s) => s.background);

  useWakeLock(!!view);

  // A distinct double buzz when it becomes your turn to act (once per phase),
  // so a phone face-down on the table still tells you to pick it up.
  const buzzedFor = useRef<string | null>(null);
  // During a trial only the accused is buzzed (everyone else has already voted).
  const myTurn = !!view && (view.phase === 'DEFENSE' ? view.accusedId === view.me.id : TURN_ACTIONS.has(view.actionKind));
  const turnKey = view && myTurn ? `${view.roomCode}-${view.phase}-${view.round}` : null;
  useEffect(() => {
    if (!turnKey || buzzedFor.current === turnKey) return;
    buzzedFor.current = turnKey;
    haptic([80, 60, 80]);
  }, [turnKey]);

  useEffect(() => {
    document.documentElement.dataset.time = time === 'day' || (time === 'end' && view?.winner === 'VILLAGE') ? 'day' : 'night';
    document.documentElement.dataset.ghost = String(ghost);
    document.documentElement.dataset.reducedMotion = String(reduced);
    const colors = backgroundInfo(background).themeColor;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', time === 'day' ? colors.day : colors.night);
  }, [time, ghost, reduced, view?.winner, background]);

  // Ambience follows the time of day; silent in menus.
  useEffect(() => {
    setAmbience(!view || view.phase === 'LOBBY' || view.phase === 'GAME_OVER' ? null : time === 'day' ? 'day' : 'night');
  }, [time, view?.phase, view]);

  const announcement = useMemo(() => {
    if (!view) return 'NIGHTFALL. Create or join a room.';
    const i = instructionFor(view);
    const role = view.phase === 'ROLE_REVEAL' && view.me.role ? ` Your role is ${ROLE_INFO[view.me.role].name}.` : '';
    return `${PHASE_LABEL[view.phase]}${view.round ? ` ${view.round}` : ''}. ${i.title}. ${i.text}${role}`;
  }, [view?.phase, view?.round, view?.me.role]); // eslint-disable-line react-hooks/exhaustive-deps

  const screenKey = view ? `${view.phase}-${view.round}` : restoring ? 'restoring' : 'landing';

  return (
    <>
      <a href="#main" className="sr-only-focusable fixed left-2 top-2 z-[70] rounded bg-villager px-3 py-2 text-charcoal">
        Skip to content
      </a>
      <Atmosphere time={time} winner={view?.winner ?? null} ghost={ghost} />
      <div className="grain" aria-hidden />
      <Cinematics phase={view?.phase ?? null} round={view?.round ?? 0} />
      <div id="main" className="relative min-h-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={screenKey}
            className="min-h-dvh"
            initial={{ opacity: 0, scale: reduced ? 1 : 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: reduced ? 1 : 1.01 }}
            transition={{ duration: reduced ? 0.15 : 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            {view ? <Screen view={view} /> : restoring ? <RestoringSkeleton /> : <Landing />}
          </motion.div>
        </AnimatePresence>
      </div>
      <Toasts />
      <ConnectionBanner />
      <WakeScreen />
      <LiveAnnouncer message={announcement} />
    </>
  );
}
