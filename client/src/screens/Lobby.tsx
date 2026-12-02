import { motion } from 'framer-motion';
import { useEffect, useRef, useState } from 'react';
import { MAX_PLAYERS, MIN_PLAYERS, ROOM_CODE_ALPHABET, SETTINGS_LIMITS, type PlayerView, type RoomSettings } from '@nightfall/shared';
import { Button } from '../components/Button';
import { GameShell } from '../components/GameShell';
import { BotIcon, CopyIcon, QrIcon, ShareIcon } from '../components/Icons';
import { PlayerCircle } from '../components/PlayerCircle';
import { QrSheet } from '../components/QrSheet';
import { Campfire } from '../fx/Campfire';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { play } from '../fx/sound';
import { api, attempt } from '../net/api';
import { useGame } from '../store/useGame';

/** Each letter rolls like a slot machine before settling. */
function SlotCode({ code }: { code: string }) {
  const reduced = useReducedMotion();
  return (
    <div className="flex gap-2" aria-label={`Room code ${code.split('').join(' ')}`}>
      {code.split('').map((ch, i) => (
        <SlotLetter key={i} target={ch} delay={i * 220} reduced={reduced} />
      ))}
    </div>
  );
}

function SlotLetter({ target, delay, reduced }: { target: string; delay: number; reduced: boolean }) {
  const [ch, setCh] = useState(reduced ? target : ROOM_CODE_ALPHABET[0]);
  const [done, setDone] = useState(reduced);
  useEffect(() => {
    if (reduced) return;
    let n = 0;
    const spins = 10 + Math.floor(delay / 60);
    const id = setInterval(() => {
      n++;
      if (n >= spins) {
        setCh(target);
        setDone(true);
        clearInterval(id);
      } else setCh(ROOM_CODE_ALPHABET[Math.floor(Math.random() * ROOM_CODE_ALPHABET.length)]);
    }, 55);
    return () => clearInterval(id);
  }, [target, delay, reduced]);
  return (
    <motion.span
      aria-hidden
      className="glass grid h-16 w-13 place-items-center overflow-hidden rounded-xl font-display text-4xl font-extrabold text-villager sm:h-20 sm:w-16 sm:text-5xl"
      animate={done ? { scale: [1.25, 1], textShadow: '0 0 24px rgb(233 216 166 / 0.7)' } : { scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 15 }}
    >
      <motion.span key={ch} initial={done ? false : { y: -24, opacity: 0.3 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.05 }}>
        {ch}
      </motion.span>
    </motion.span>
  );
}

function Stepper({ label, value, limits, step, onChange, disabled }: { label: string; value: number; limits: readonly [number, number]; step: number; onChange: (v: number) => void; disabled: boolean }) {
  const fmt = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`);
  return (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-1">
        <button disabled={disabled || value <= limits[0]} onClick={() => onChange(Math.max(limits[0], value - step))} className="grid h-10 w-10 place-items-center rounded-full bg-white/8 text-lg disabled:opacity-30" aria-label={`Decrease ${label}`}>
          −
        </button>
        <span className="w-14 text-center font-semibold tabular" aria-live="polite">
          {fmt(value)}
        </span>
        <button disabled={disabled || value >= limits[1]} onClick={() => onChange(Math.min(limits[1], value + step))} className="grid h-10 w-10 place-items-center rounded-full bg-white/8 text-lg disabled:opacity-30" aria-label={`Increase ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}

function RoleToggle({ label, color, on, onChange, disabled, note }: { label: string; color: string; on: boolean; onChange: (v: boolean) => void; disabled: boolean; note?: string }) {
  return (
    <button
      disabled={disabled}
      onClick={() => onChange(!on)}
      role="switch"
      aria-checked={on}
      className="flex min-h-11 items-center gap-2 rounded-full border px-3 text-sm transition disabled:cursor-default"
      style={{ borderColor: on ? color : 'rgb(255 255 255 / 0.12)', color: on ? color : 'rgb(241 241 241 / 0.45)', background: on ? `${color}18` : 'transparent' }}
    >
      <span className="h-2.5 w-2.5 rounded-full" style={{ background: on ? color : 'transparent', border: `1.5px solid ${color}` }} />
      {label}
      {note && <span className="text-[10px] opacity-70">{note}</span>}
    </button>
  );
}

function HostSettings({ view }: { view: PlayerView }) {
  const s = view.settings;
  const host = view.me.isHost;
  const update = (patch: Partial<RoomSettings>) => void attempt(api.settings(patch));
  return (
    <details className="glass group w-full rounded-2xl px-4 py-2 text-ink" open={host}>
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-semibold">
        Game settings {!host && <span className="text-xs font-normal text-ink/50">(host only)</span>}
        <span className="transition group-open:rotate-180" aria-hidden>
          ▾
        </span>
      </summary>
      <div className="pb-2">
        <Stepper label="Discussion" value={s.discussionSeconds} limits={SETTINGS_LIMITS.discussionSeconds} step={15} onChange={(v) => update({ discussionSeconds: v })} disabled={!host} />
        <Stepper label="Voting" value={s.votingSeconds} limits={SETTINGS_LIMITS.votingSeconds} step={5} onChange={(v) => update({ votingSeconds: v })} disabled={!host} />
        <Stepper label="Night" value={s.nightSeconds} limits={SETTINGS_LIMITS.nightSeconds} step={5} onChange={(v) => update({ nightSeconds: v })} disabled={!host} />
        <div className="mt-2 flex flex-wrap gap-2">
          <RoleToggle label="Doctor" color="#2EC4B6" on={s.enableDoctor} onChange={(v) => update({ enableDoctor: v })} disabled={!host} />
          <RoleToggle label="Detective" color="#4CC9F0" on={s.enableDetective} onChange={(v) => update({ enableDetective: v })} disabled={!host} />
          <RoleToggle label="Jester" color="#9D4EDD" on={s.enableJester} onChange={(v) => update({ enableJester: v })} disabled={!host} note="10+" />
          <RoleToggle label="Last words" color="#F4A261" on={s.enableLastWords} onChange={(v) => update({ enableLastWords: v })} disabled={!host} />
        </div>
      </div>
    </details>
  );
}

export function Lobby({ view }: { view: PlayerView }) {
  const push = useGame((s) => s.pushToast);
  const [starting, setStarting] = useState(false);
  const [qr, setQr] = useState(false);
  const n = view.players.length;
  const enough = n >= MIN_PLAYERS;
  // Soft whoosh as each new player flies into the circle.
  const prevCount = useRef(n);
  useEffect(() => {
    if (n > prevCount.current) play('whoosh');
    prevCount.current = n;
  }, [n]);
  const link = `${location.origin}/?room=${view.roomCode}${view.dev ? '&dev=1' : ''}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      push({ kind: 'info', text: 'Invite link copied' });
    } catch {
      push({ kind: 'info', text: `Room code: ${view.roomCode}` });
    }
  };
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'NIGHTFALL', text: `Join my NIGHTFALL game! Code: ${view.roomCode}`, url: link });
      } catch {
        /* cancelled */
      }
    } else void copy();
  };

  const start = async () => {
    setStarting(true);
    await attempt(api.start());
    setStarting(false);
  };

  return (
    <GameShell
      view={view}
      footer={
        <div className="grid gap-3">
          {view.dev && (
            <Button variant="ghost" size="md" onClick={() => void attempt(api.addBot())} disabled={n >= MAX_PLAYERS}>
              <BotIcon size={18} /> Add bot
            </Button>
          )}
          {view.me.isHost ? (
            <Button onClick={start} disabled={!enough} pulse={enough} loading={starting}>
              {enough ? 'Start the night' : `Waiting for players (${n}/${MIN_PLAYERS})`}
            </Button>
          ) : (
            <div className="glass flex min-h-14 items-center justify-center gap-2 rounded-2xl text-sm text-fg-muted">
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-villager" animate={{ opacity: [0.2, 1, 0.2] }} transition={{ repeat: Infinity, duration: 1.2, delay: i * 0.2 }} />
                ))}
              </span>
              Waiting for the host
            </div>
          )}
        </div>
      }
    >
      <div className="flex w-full max-w-md flex-col items-center gap-4">
        <div className="flex flex-col items-center gap-3">
          <SlotCode code={view.roomCode} />
          <div className="flex gap-2">
            <Button variant="ghost" size="md" onClick={copy} aria-label="Copy invite link">
              <CopyIcon size={16} /> Copy
            </Button>
            <Button variant="ghost" size="md" onClick={share} aria-label="Share invite">
              <ShareIcon size={16} /> Share
            </Button>
            <Button variant="ghost" size="md" onClick={() => setQr(true)} aria-label="Show QR code to join">
              <QrIcon size={16} /> QR
            </Button>
          </div>
          <QrSheet open={qr} onClose={() => setQr(false)} link={link} code={view.roomCode} />
        </div>
        <PlayerCircle
          players={view.players}
          meId={view.me.id}
          label={`${n} players in the lobby`}
          flyIn
          center={
            <div className="flex flex-col items-center">
              <Campfire size={90} />
              <span className="mt-1 font-display text-lg font-bold tabular text-fg">
                {n}
                <span className="text-fg-muted">/{MAX_PLAYERS}</span>
              </span>
            </div>
          }
        />
        <HostSettings view={view} />
      </div>
    </GameShell>
  );
}
