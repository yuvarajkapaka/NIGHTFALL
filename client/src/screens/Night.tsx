import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useState } from 'react';
import { ROLE_INFO, type PlayerView, type PublicPlayer } from '@nightfall/shared';
import type { Marker } from '../components/Avatar';
import { Button } from '../components/Button';
import { CountdownRing, phaseTotalSeconds } from '../components/CountdownRing';
import { GameShell } from '../components/GameShell';
import { MagnifierIcon, MoonIcon } from '../components/Icons';
import { PlayerCircle } from '../components/PlayerCircle';
import { play } from '../fx/sound';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { haptic } from '../lib/haptics';
import { actionColor } from '../lib/roles';
import { api, attempt } from '../net/api';

const nameOf = (v: PlayerView, id: string | null | undefined) => v.players.find((p) => p.id === id)?.name ?? '—';

/** The Detective's notebook: every result so far. */
export function DetectiveNotes({ view }: { view: PlayerView }) {
  if (view.me.role !== 'DETECTIVE' || view.investigations.length === 0) return null;
  return (
    <div className="glass mt-2 w-full max-w-sm rounded-2xl px-4 py-3 text-sm">
      <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-detective">
        <MagnifierIcon size={14} /> Case notes
      </p>
      <ul className="space-y-1">
        {view.investigations.map((i) => (
          <li key={i.round} className="flex justify-between gap-3">
            <span className="text-fg-muted">Night {i.round}</span>
            <span className="font-semibold">{nameOf(view, i.targetId)}</span>
            <span className={`font-display font-bold ${i.isMafia ? 'text-mafia' : 'text-detective'}`}>{i.isMafia ? 'MAFIA' : 'INNOCENT'}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function NightCenter({ view }: { view: PlayerView }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <CountdownRing endsAt={view.phaseEndsAt} total={phaseTotalSeconds(view)} size={104} label="night" />
    </div>
  );
}

/** Mafia / Doctor / Detective choose a target on the circle. */
function ActorNight({ view }: { view: PlayerView }) {
  const kind = view.actionKind!;
  const night = view.night!;
  const color = actionColor(kind);
  const reduced = useReducedMotion();
  const [pending, setPending] = useState<string | null>(null); // detective's unconfirmed pick
  const [optimistic, setOptimistic] = useState<string | null | undefined>(undefined);
  const [sweeping, setSweeping] = useState(false);
  const detectiveLocked = kind === 'INVESTIGATE' && !!night.myTargetId;

  useEffect(() => setOptimistic(undefined), [night.myTargetId]);

  const canSelect = (p: PublicPlayer) => {
    if (!p.alive) return false;
    if (kind === 'KILL') return p.role !== 'MAFIA';
    if (kind === 'SAVE') return p.id !== night.blockedSaveId;
    if (kind === 'INVESTIGATE') return !detectiveLocked && p.id !== view.me.id;
    return false;
  };

  const select = async (p: PublicPlayer) => {
    haptic(15);
    play('select');
    if (kind === 'INVESTIGATE') return setPending(pending === p.id ? null : p.id);
    const current = optimistic !== undefined ? optimistic : night.myTargetId;
    const next = current === p.id ? null : p.id;
    setOptimistic(next);
    if (!(await attempt(api.nightTarget(next)))) setOptimistic(undefined);
  };

  const investigate = async () => {
    if (!pending) return;
    setSweeping(true);
    play('whoosh');
    const ok = await attempt(api.nightTarget(pending));
    if (!ok) return setSweeping(false);
    setTimeout(
      () => {
        setSweeping(false);
        play('stamp');
        haptic([30, 40, 60]);
      },
      reduced ? 100 : 1500,
    );
  };

  // Teammates' live picks shown as small crimson markers.
  const markers = useMemo(() => {
    const m: Record<string, Marker[]> = {};
    if (kind !== 'KILL' || !night.mafiaPicks) return m;
    for (const [mafiaId, targetId] of Object.entries(night.mafiaPicks)) {
      if (mafiaId === view.me.id) continue;
      (m[targetId] ??= []).push({ id: mafiaId, name: nameOf(view, mafiaId), color: '#D62839' });
    }
    return m;
  }, [kind, night.mafiaPicks, view]);

  const stamps = useMemo(() => {
    const s: Record<string, 'MAFIA' | 'INNOCENT'> = {};
    for (const i of view.investigations) if (i.round !== view.round || !sweeping) s[i.targetId] = i.isMafia ? 'MAFIA' : 'INNOCENT';
    return s;
  }, [view.investigations, view.round, sweeping]);

  const selectedId = kind === 'INVESTIGATE' ? (night.myTargetId ?? pending) : optimistic !== undefined ? optimistic : night.myTargetId;
  const tonight = view.investigations.find((i) => i.round === view.round);

  const footer =
    kind === 'INVESTIGATE' ? (
      detectiveLocked ? (
        <AnimatePresence>
          {tonight && !sweeping && (
            <motion.div
              initial={{ scale: 1.6, opacity: 0, rotate: -6 }}
              animate={{ scale: 1, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 500, damping: 16 }}
              className="glass rounded-2xl p-4 text-center"
              style={{ borderColor: tonight.isMafia ? '#D62839' : '#4CC9F0' }}
              role="status"
            >
              <p className="text-sm text-fg-muted">{nameOf(view, tonight.targetId)} is…</p>
              <p className={`font-display text-3xl font-extrabold tracking-widest ${tonight.isMafia ? 'text-mafia' : 'text-detective'}`}>{tonight.isMafia ? 'MAFIA' : 'INNOCENT'}</p>
            </motion.div>
          )}
        </AnimatePresence>
      ) : (
        <Button variant="role" color={ROLE_INFO.DETECTIVE.color} disabled={!pending} onClick={investigate} loading={sweeping}>
          <MagnifierIcon size={18} /> {pending ? `Investigate ${nameOf(view, pending)}` : 'Pick someone to investigate'}
        </Button>
      )
    ) : (
      <div className="glass flex min-h-14 items-center justify-center rounded-2xl px-4 text-center text-sm" role="status">
        {selectedId ? (
          <span>
            {kind === 'KILL' ? 'Your target: ' : 'Protecting: '}
            <b style={{ color }}>{nameOf(view, selectedId)}</b>
            <span className="text-fg-muted"> · tap again to change</span>
          </span>
        ) : kind === 'SAVE' && night.blockedSaveId ? (
          <span className="text-fg-muted">You protected {nameOf(view, night.blockedSaveId)} last night, so you can’t protect them again.</span>
        ) : (
          <span className="text-fg-muted">Tap a player on the circle</span>
        )}
      </div>
    );

  return (
    <GameShell view={view} footer={footer}>
      <div className="relative w-full">
        <PlayerCircle
          players={view.players}
          meId={view.me.id}
          label="Choose a target"
          canSelect={canSelect}
          selectedId={selectedId}
          onSelect={select}
          reticle={kind}
          accent={color}
          markers={markers}
          stamps={stamps}
          center={<NightCenter view={view} />}
        />
        {/* Magnifying glass sweeps across the circle while the investigation runs */}
        <AnimatePresence>
          {sweeping && (
            <motion.div
              className="pointer-events-none absolute left-1/2 top-1/2 text-detective drop-shadow-[0_0_14px_#4CC9F0]"
              initial={{ x: '-150%', y: '-50%', rotate: -20, opacity: 0 }}
              animate={{ x: ['-150%', '40%', '-90%', '-50%'], rotate: [-20, 15, -10, 0], opacity: 1 }}
              exit={{ opacity: 0, scale: 1.6 }}
              transition={{ duration: 1.4, ease: 'easeInOut' }}
            >
              <MagnifierIcon size={72} strokeWidth={1.4} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <DetectiveNotes view={view} />
    </GameShell>
  );
}

/** Villagers: calm sleeping screen. Local-only "suspect" taps act as a decoy so
 *  nobody can tell who has a night role just by watching who taps their phone. */
function SleepingNight({ view }: { view: PlayerView }) {
  const [suspect, setSuspect] = useState<string | null>(null);
  const reduced = useReducedMotion();
  return (
    <GameShell
      view={view}
      footer={<p className="text-center text-xs text-fg-muted">Tap someone you suspect. Only you can see it, so nobody can tell your role from your tapping.</p>}
    >
      <PlayerCircle
        players={view.players}
        meId={view.me.id}
        label="The village sleeps"
        canSelect={(p) => p.alive && p.id !== view.me.id}
        selectedId={suspect}
        onSelect={(p) => setSuspect(suspect === p.id ? null : p.id)}
        reticle="INVESTIGATE"
        accent="#E9D8A6"
        center={
          <div className="relative grid place-items-center">
            <motion.div
              className="absolute h-32 w-32 rounded-full"
              style={{ background: 'radial-gradient(circle, rgb(233 216 166 / 0.35), transparent 70%)' }}
              animate={reduced ? undefined : { scale: [0.85, 1.25, 0.85], opacity: [0.5, 1, 0.5] }}
              transition={{ repeat: Infinity, duration: 6, ease: 'easeInOut' }}
            />
            <MoonIcon size={34} className="relative text-villager" />
            <motion.p className="relative mt-2 font-display text-sm tracking-[0.2em] text-villager" animate={reduced ? undefined : { opacity: [0.5, 1, 0.5] }} transition={{ repeat: Infinity, duration: 6 }}>
              breathe…
            </motion.p>
          </div>
        }
      />
    </GameShell>
  );
}

/** Dead players watch everything: Mafia picks, the Doctor's save, the Detective's target. */
function SpectatorNight({ view }: { view: PlayerView }) {
  const n = view.night;
  const markers = useMemo(() => {
    const m: Record<string, Marker[]> = {};
    if (!n) return m;
    for (const [mafiaId, targetId] of Object.entries(n.mafiaPicks ?? {})) (m[targetId] ??= []).push({ id: mafiaId, name: nameOf(view, mafiaId), color: '#D62839' });
    if (n.doctorSaveId) (m[n.doctorSaveId] ??= []).push({ id: 'doctor', name: 'Doctor', color: '#2EC4B6' });
    if (n.detectiveTargetId) (m[n.detectiveTargetId] ??= []).push({ id: 'detective', name: 'Detective', color: '#4CC9F0' });
    return m;
  }, [n, view]);
  return (
    <GameShell view={view} footer={<p className="text-center text-xs text-fg-muted">Crimson: Mafia picks · Emerald: Doctor · Blue: Detective · {n?.pendingActors ?? 0} still deciding</p>}>
      <PlayerCircle players={view.players} meId={view.me.id} label="Spectating the night" markers={markers} center={<NightCenter view={view} />} />
    </GameShell>
  );
}

export function Night({ view }: { view: PlayerView }) {
  if (view.me.isSpectator) return <SpectatorNight view={view} />;
  if (view.actionKind === 'KILL' || view.actionKind === 'SAVE' || view.actionKind === 'INVESTIGATE') return <ActorNight view={view} />;
  return <SleepingNight view={view} />;
}
