import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { ROLE_INFO, type PlayerView } from '@nightfall/shared';
import { Avatar } from '../components/Avatar';
import { Button } from '../components/Button';
import { CountdownRing, phaseTotalSeconds } from '../components/CountdownRing';
import { GameShell } from '../components/GameShell';
import { RoleCardBack, RoleCardFace } from '../components/RoleCard';
import { ParticleBurst, type ParticleHandle } from '../fx/ParticleBurst';
import { play } from '../fx/sound';
import { Typewriter } from '../fx/Typewriter';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { useViewport } from '../hooks/useViewport';
import { haptic } from '../lib/haptics';
import { api, attempt } from '../net/api';

export function RoleReveal({ view }: { view: PlayerView }) {
  const role = view.me.role!;
  const info = ROLE_INFO[role];
  const reduced = useReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [revealedOnce, setRevealedOnce] = useState(false);
  const particles = useRef<ParticleHandle>(null);
  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heldFlip = useRef(false);
  const me = view.players.find((p) => p.id === view.me.id);
  const partners = view.players.filter((p) => p.id !== view.me.id && p.role === 'MAFIA');
  const readyCount = view.players.filter((p) => p.ready).length;
  const vp = useViewport();
  // Fit both axes: ~56% of the width on phones (leaving the timer its own corner),
  // and short enough that the 5:7 card, header and button fit in landscape.
  // Never below a readable 140px.
  const cardWidth = Math.round(Math.max(140, Math.min(250, vp.width * 0.56, (vp.height - 300) / 1.5)));
  // The stage is wider than the card for the glow, but never wider than the screen.
  const stageWidth = Math.min(cardWidth * 1.6, vp.width - 24);

  // Partners light up one by one, each with a soft chime.
  useEffect(() => {
    if (!revealedOnce || reduced) return;
    const ts = partners.map((_, i) => setTimeout(() => play('select', 0.8), 2000 + i * 600));
    return () => ts.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealedOnce]);

  const flip = () => {
    const next = !flipped;
    setFlipped(next);
    play('flip');
    haptic(next ? [20, 40, 30] : 10);
    if (next && !revealedOnce) {
      setRevealedOnce(true);
      setTimeout(() => {
        play(role === 'MAFIA' ? 'slash' : 'reveal');
        particles.current?.burst({ colors: [info.color, '#ffffff', info.color], count: 120, speed: 9, shape: 'spark', life: 80 });
      }, reduced ? 0 : 280);
    }
  };

  return (
    <GameShell
      view={view}
      footer={
        <div className="grid gap-2">
          <Button
            onClick={() => void attempt(api.roleReady())}
            disabled={!revealedOnce || me?.ready}
            variant={revealedOnce ? 'role' : 'primary'}
            color={info.color}
          >
            {me?.ready ? `Waiting for others (${readyCount}/${view.players.length})` : revealedOnce ? 'I’m ready' : 'Tap the card first'}
          </Button>
        </div>
      }
    >
      <div className="relative flex w-full flex-col items-center">
        <div className="absolute right-0 top-0 z-10 sm:right-6">
          <CountdownRing endsAt={view.phaseEndsAt} total={phaseTotalSeconds(view)} size={vp.width < 400 ? 48 : 56} />
        </div>

        {/* Card stage */}
        <div className="relative grid place-items-center" style={{ perspective: 1200, width: stageWidth, height: cardWidth * 1.5 }}>
          <ParticleBurst ref={particles} className="z-20" />
          {/* glow burst */}
          <AnimatePresence>
            {flipped && (
              <motion.div
                className="pointer-events-none absolute rounded-full"
                style={{ width: cardWidth, height: cardWidth, background: `radial-gradient(circle, ${info.color}aa, transparent 65%)` }}
                initial={{ scale: 0.2, opacity: 0 }}
                animate={{ scale: [0.2, 2.4, 1.6], opacity: [0, 0.9, 0.45] }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ duration: reduced ? 0.2 : 1.1, ease: 'easeOut' }}
              />
            )}
          </AnimatePresence>

          <motion.div
            initial={reduced ? { opacity: 0 } : { y: -500, rotate: -12, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { y: 0, rotate: [-12, 5, -3, 1.5, 0], opacity: 1 }}
            transition={reduced ? { duration: 0.3 } : { y: { type: 'spring', stiffness: 120, damping: 13 }, rotate: { duration: 1.3, times: [0, 0.45, 0.65, 0.82, 1] }, opacity: { duration: 0.2 } }}
          >
            <motion.button
              onClick={() => (heldFlip.current ? (heldFlip.current = false) : flip())}
              onPointerDown={() => {
                // "Hold" also flips, for players who instinctively press and hold.
                holdTimer.current = setTimeout(() => {
                  if (!flipped) {
                    heldFlip.current = true;
                    flip();
                  }
                }, 450);
              }}
              onPointerUp={() => clearTimeout(holdTimer.current)}
              onPointerLeave={() => clearTimeout(holdTimer.current)}
              aria-label={flipped ? `Your role is ${info.name}. Tap to hide.` : 'Tap to reveal your role'}
              aria-pressed={flipped}
              className="relative block rounded-[22px]"
              style={{ width: cardWidth, aspectRatio: '5 / 7', transformStyle: 'preserve-3d' }}
              animate={{ rotateY: flipped ? 180 : 0 }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              transition={{ rotateY: { type: 'spring', stiffness: 90, damping: 14 } }}
            >
              <span className="absolute inset-0" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}>
                <RoleCardBack width={cardWidth} />
                {!flipped && !revealedOnce && (
                  <motion.span
                    className="absolute inset-x-0 bottom-6 text-center text-xs font-semibold uppercase tracking-[0.3em] text-villager"
                    animate={{ opacity: [0.4, 1, 0.4] }}
                    transition={{ repeat: Infinity, duration: 1.8 }}
                  >
                    Tap to reveal
                  </motion.span>
                )}
              </span>
              <span className="absolute inset-0" style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
                <RoleCardFace role={role} width={cardWidth} />
              </span>
            </motion.button>
          </motion.div>
        </div>

        {/* Role name + goal, typed in */}
        <div className="min-h-24 text-center" aria-live="polite">
          {revealedOnce && (
            <>
              <p className="text-xs uppercase tracking-[0.35em] text-fg-muted">You are the</p>
              <h2 className="font-display text-4xl font-extrabold tracking-[0.12em] text-glow" style={{ color: info.color }}>
                <Typewriter text={info.name.toUpperCase()} speed={90} delay={reduced ? 0 : 450} />
              </h2>
              <motion.p className="mx-auto mt-1 max-w-xs text-sm text-fg-muted" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 1.3 }}>
                {info.goal}
              </motion.p>
            </>
          )}
        </div>

        {/* Mafia partners light up one by one */}
        {revealedOnce && partners.length > 0 && (
          <motion.div className="mt-3 flex flex-col items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 1.6 }}>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.3em] text-mafia">Your partners in crime</p>
            <div className="flex gap-4">
              {partners.map((p, i) => (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0.25, filter: 'grayscale(1)' }}
                  animate={{ opacity: 1, filter: 'grayscale(0)' }}
                  transition={{ delay: reduced ? 0 : 2 + i * 0.6, duration: 0.6 }}
                >
                  <Avatar player={p} isMe={false} size={58} />
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </GameShell>
  );
}
