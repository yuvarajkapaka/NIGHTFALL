import { motion } from 'framer-motion';
import { useEffect } from 'react';
import { ROLE_INFO, type PlayerView, type Role } from '@nightfall/shared';
import { GameShell } from '../components/GameShell';
import { RoleIcon, ShieldIcon, SunIcon, TombIcon } from '../components/Icons';
import { PlayerCircle } from '../components/PlayerCircle';
import { play } from '../fx/sound';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { haptic } from '../lib/haptics';

/** Tombstone rises from below, the victim's role carved into it. */
function Tombstone({ name, role, isMe }: { name: string; role: Role | null; isMe: boolean }) {
  const reduced = useReducedMotion();
  const info = role ? ROLE_INFO[role] : null;
  return (
    <motion.div
      className="relative mx-auto flex w-56 flex-col items-center rounded-t-[999px] border border-white/15 px-5 pb-5 pt-10 text-center"
      style={{ background: 'linear-gradient(180deg, #5d5a66, #33313b 70%, #24222a)', boxShadow: '0 30px 60px rgb(0 0 0 / 0.6), inset 0 2px 0 rgb(255 255 255 / 0.2)' }}
      initial={reduced ? { opacity: 0 } : { y: 240, opacity: 0, rotate: -3 }}
      animate={reduced ? { opacity: 1 } : { y: 0, opacity: 1, rotate: [-3, 1.5, 0] }}
      transition={{ delay: reduced ? 0 : 1.1, type: 'spring', stiffness: 70, damping: 13 }}
      role="status"
    >
      <TombIcon size={22} className="mb-1 text-white/50" />
      <p className="font-display text-xs uppercase tracking-[0.3em] text-white/60">Here lies</p>
      <p className="mt-1 font-display text-2xl font-extrabold text-white">{isMe ? 'You' : name}</p>
      {info && (
        <motion.p
          className="mt-3 flex items-center gap-1.5 font-display text-lg font-bold tracking-widest"
          style={{ color: info.color, textShadow: `0 0 16px ${info.color}` }}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: reduced ? 0 : 2.1 }}
        >
          <RoleIcon role={role!} size={18} /> {info.name.toUpperCase()}
        </motion.p>
      )}
      <div className="absolute -bottom-3 h-4 w-72 rounded-full bg-[#1b1a14] blur-[2px]" aria-hidden />
    </motion.div>
  );
}

export function Dawn({ view }: { view: PlayerView }) {
  const res = view.nightResult;
  const victim = view.players.find((p) => p.id === res?.killedId);
  const reduced = useReducedMotion();

  useEffect(() => {
    const t = setTimeout(
      () => {
        if (victim) {
          play('gong');
          haptic([40, 60, 120]);
        } else if (res?.savedSomeone) play('shimmer');
      },
      reduced ? 0 : 900,
    );
    return () => clearTimeout(t);
  }, [victim, res?.savedSomeone, reduced]);

  return (
    <GameShell view={view} banner={false}>
      <div className="flex w-full max-w-md flex-col items-center gap-5 text-center">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
          <SunIcon size={30} className="mx-auto text-fg" />
          <h1 className="mt-2 font-display text-3xl font-extrabold tracking-wide text-fg">Day {view.round}</h1>
        </motion.div>

        {victim ? (
          <>
            <motion.p className="text-lg text-fg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 0.5 }}>
              {victim.id === view.me.id ? 'The Mafia came for you in the night.' : `${victim.name} was found dead this morning.`}
            </motion.p>
            <Tombstone name={victim.name} role={victim.role === 'HIDDEN' ? null : victim.role} isMe={victim.id === view.me.id} />
            {victim.id === view.me.id && <p className="text-sm text-fg-muted">You are now a ghost. You can see every role, but you can’t vote or speak to the living.</p>}
          </>
        ) : res?.savedSomeone ? (
          <div className="relative w-full">
            <PlayerCircle players={view.players} meId={view.me.id} label="Everyone survived" />
            <motion.div
              className="pointer-events-none absolute inset-0 grid place-items-center"
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{ opacity: [0, 1, 0.85], scale: [0.6, 1.05, 1] }}
              transition={{ delay: reduced ? 0 : 0.8, duration: 1.2 }}
            >
              <div className="relative grid aspect-square w-[80%] max-w-[420px] place-items-center rounded-full border-2 border-doctor/70" style={{ background: 'radial-gradient(circle, rgb(46 196 182 / 0.25), transparent 70%)', boxShadow: '0 0 60px rgb(46 196 182 / 0.6), inset 0 0 60px rgb(46 196 182 / 0.4)' }}>
                <motion.div className="absolute inset-0 rounded-full" style={{ background: 'conic-gradient(from 0deg, transparent, rgb(46 196 182 / 0.5), transparent 30%)' }} animate={reduced ? undefined : { rotate: 360 }} transition={{ repeat: Infinity, duration: 3, ease: 'linear' }} />
                <ShieldIcon size={64} className="relative text-doctor drop-shadow-[0_0_20px_#2EC4B6]" />
              </div>
            </motion.div>
            <motion.p className="mt-4 font-display text-xl font-bold text-fg" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 1.6 }} role="status">
              The Doctor saved someone tonight.
            </motion.p>
          </div>
        ) : (
          <>
            <PlayerCircle players={view.players} meId={view.me.id} label="Everyone survived" />
            <p className="font-display text-xl font-bold text-fg" role="status">
              A quiet night. Everyone survived.
            </p>
          </>
        )}
      </div>
    </GameShell>
  );
}
