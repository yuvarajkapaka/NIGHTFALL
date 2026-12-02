import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { SKIP, type PlayerView, type RoundRecord } from '@nightfall/shared';
import { Button } from '../components/Button';
import { GameShell } from '../components/GameShell';
import { MoonIcon, SunIcon } from '../components/Icons';
import { RoleCardBack, RoleCardFace } from '../components/RoleCard';
import { ParticleBurst, type ParticleHandle } from '../fx/ParticleBurst';
import { play } from '../fx/sound';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { winnerTitle } from '../lib/copy';
import { api, attempt } from '../net/api';

export const WINNER_COLOR = { MAFIA: '#D62839', VILLAGE: '#E9C46A', JESTER: '#9D4EDD' } as const;

function FlipCard({ view, playerId, index }: { view: PlayerView; playerId: string; index: number }) {
  const reduced = useReducedMotion();
  const p = view.players.find((x) => x.id === playerId)!;
  const role = p.role === 'HIDDEN' ? null : p.role;
  const won = view.winnerIds.includes(p.id);
  const [flipped, setFlipped] = useState(reduced);
  useEffect(() => {
    if (reduced) return;
    const t = setTimeout(() => {
      setFlipped(true);
      play('flip', 1 + index * 0.03);
    }, 1400 + index * 260);
    return () => clearTimeout(t);
  }, [index, reduced]);
  const w = 92;
  return (
    <div className="flex flex-col items-center" style={{ perspective: 800 }}>
      <motion.div className="relative" style={{ width: w, aspectRatio: '5 / 7', transformStyle: 'preserve-3d' }} animate={{ rotateY: flipped ? 180 : 0 }} transition={{ type: 'spring', stiffness: 90, damping: 13 }}>
        <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
          <RoleCardBack width={w} />
        </div>
        <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}>
          {role && <RoleCardFace role={role} width={w} compact style={{ filter: p.alive ? undefined : 'grayscale(0.7) brightness(0.8)' }} />}
        </div>
      </motion.div>
      <span className={`mt-1.5 max-w-[92px] truncate text-xs font-semibold ${won ? 'text-fg' : 'text-fg-muted'}`}>
        {won && '★ '}
        {p.id === view.me.id ? 'You' : p.name}
      </span>
      {!p.alive && <span className="text-[10px] uppercase tracking-wider text-fg-muted">dead</span>}
    </div>
  );
}

function Timeline({ view }: { view: PlayerView }) {
  const name = (id: string | null | undefined) => (id ? (view.players.find((p) => p.id === id)?.name ?? '—') : '—');
  const voteLine = (r: RoundRecord) => {
    const counts: Record<string, number> = {};
    for (const t of Object.values(r.votes)) counts[t] = (counts[t] ?? 0) + 1;
    const parts = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([t, n]) => `${t === SKIP ? 'Skip' : name(t)} ×${n}`);
    return parts.length ? parts.join(', ') : 'No votes';
  };
  if (!view.history?.length) return null;
  return (
    <section className="glass w-full max-w-md rounded-3xl p-5 text-left" aria-label="Match summary">
      <h2 className="mb-4 font-display text-lg font-bold tracking-wide text-fg">Match summary</h2>
      <ol className="relative space-y-5 border-l border-white/15 pl-5">
        {view.history.map((r) => (
          <li key={r.round} className="relative">
            <span className="absolute -left-[29px] top-0 grid h-6 w-6 place-items-center rounded-full bg-night-1 text-villager ring-1 ring-white/20">
              <MoonIcon size={13} />
            </span>
            <p className="font-display text-sm font-bold text-fg">Night {r.round}</p>
            <ul className="mt-1 space-y-0.5 text-sm text-fg-muted">
              <li>
                <span className="text-mafia">Mafia</span> targeted <b className="text-fg">{name(r.mafiaTargetId)}</b>
              </li>
              {r.doctorSaveId && (
                <li>
                  <span className="text-doctor">Doctor</span> protected <b className="text-fg">{name(r.doctorSaveId)}</b>
                </li>
              )}
              {r.detectiveTargetId && (
                <li>
                  <span className="text-detective">Detective</span> investigated <b className="text-fg">{name(r.detectiveTargetId)}</b> ({r.detectiveFoundMafia ? 'Mafia' : 'innocent'})
                </li>
              )}
              <li>{r.killedId ? <>☠ {name(r.killedId)} died</> : r.mafiaTargetId && r.mafiaTargetId === r.doctorSaveId ? '🛡 Saved by the Doctor' : 'No one died'}</li>
            </ul>
            <p className="mt-2 flex items-center gap-1.5 font-display text-sm font-bold text-fg">
              <SunIcon size={13} className="text-dusk-1" /> Day {r.round}
            </p>
            <p className="mt-0.5 text-sm text-fg-muted">
              Votes: {voteLine(r)} → {r.eliminatedId ? <b className="text-fg">{name(r.eliminatedId)} eliminated</b> : 'no elimination'}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function GameOver({ view }: { view: PlayerView }) {
  const winner = view.winner ?? 'VILLAGE';
  const color = WINNER_COLOR[winner];
  const particles = useRef<ParticleHandle>(null);
  const iWon = view.winnerIds.includes(view.me.id);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    play(iWon ? 'win' : 'lose');
    const colors = winner === 'MAFIA' ? ['#D62839', '#ff6b6b', '#ffb347'] : winner === 'JESTER' ? ['#9D4EDD', '#E9D8A6', '#4CC9F0'] : ['#E9C46A', '#F4A261', '#E9D8A6', '#2EC4B6'];
    const fire = () => particles.current?.burst({ colors, count: 140, x: 0.5, y: 0.35, speed: 11, shape: winner === 'MAFIA' ? 'ember' : 'confetti', life: 120 });
    const ts = [setTimeout(fire, 400), setTimeout(fire, 1300)];
    return () => ts.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const again = async () => {
    setBusy(true);
    await attempt(api.playAgain());
    setBusy(false);
  };

  return (
    <GameShell
      view={view}
      banner={false}
      footer={
        <div className="grid gap-2">
          {view.me.isHost ? (
            <Button onClick={again} loading={busy} variant="role" color={color} pulse>
              Play again
            </Button>
          ) : (
            <p className="glass rounded-2xl py-4 text-center text-sm text-fg-muted">Waiting for the host to start a new game…</p>
          )}
          <Button variant="ghost" size="md" onClick={api.leave}>
            Leave room
          </Button>
        </div>
      }
    >
      <ParticleBurst ref={particles} className="fixed z-30" />
      <div className="flex w-full max-w-xl flex-col items-center gap-6 text-center">
        <motion.div initial={{ scale: 0.6, opacity: 0, filter: 'blur(10px)' }} animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}>
          <p className="text-xs font-semibold uppercase tracking-[0.4em] text-fg-muted">{iWon ? 'Victory' : 'Defeat'}</p>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,8vw,3.2rem)] font-extrabold leading-tight text-glow" style={{ color: winner === 'VILLAGE' ? '#2a1d10' : '#fff' }}>
            {winnerTitle(winner)}
          </h1>
        </motion.div>
        <div className="flex flex-wrap justify-center gap-3">
          {view.players.map((p, i) => (
            <FlipCard key={p.id} view={view} playerId={p.id} index={i} />
          ))}
        </div>
        <Timeline view={view} />
      </div>
    </GameShell>
  );
}
