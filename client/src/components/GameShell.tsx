import { AnimatePresence, motion } from 'framer-motion';
import { useState, type ReactNode } from 'react';
import { PHASE_LABEL, ROLE_INFO, type PlayerView } from '@nightfall/shared';
import { api } from '../net/api';
import { instructionFor } from '../lib/copy';
import { usePrefs } from '../store/usePrefs';
import { Button } from './Button';
import { Chat } from './Chat';
import { GearIcon, GhostIcon, RoleIcon, SoundIcon } from './Icons';
import { HowToPlaySheet, SettingsSheet } from './Sheets';

/** "Hold to peek" at your role: hidden by default so people nearby can't see. */
export function HoldToPeek({ view }: { view: PlayerView }) {
  const [peek, setPeek] = useState(false);
  const role = view.me.role;
  if (!role) return null;
  const info = ROLE_INFO[role];
  const on = () => setPeek(true);
  const off = () => setPeek(false);
  return (
    <button
      onPointerDown={on}
      onPointerUp={off}
      onPointerLeave={off}
      onPointerCancel={off}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && on()}
      onKeyUp={off}
      onContextMenu={(e) => e.preventDefault()}
      className="glass flex h-10 min-w-[5.25rem] touch-none select-none items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold min-[420px]:min-w-[7.5rem]"
      aria-label={peek ? `Your role: ${info.name}` : 'Hold to peek at your role'}
      style={peek ? { color: info.color, borderColor: info.color, boxShadow: `0 0 18px ${info.color}66` } : undefined}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span key={String(peek)} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.12 }} className="flex items-center gap-1.5">
          {peek ? (
            <>
              <RoleIcon role={role} size={15} /> {info.name}
            </>
          ) : (
            <>
              👁 <span className="min-[420px]:hidden">Peek</span>
              <span className="hidden min-[420px]:inline">Hold to peek</span>
            </>
          )}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

function TopBar({ view, onSettings }: { view: PlayerView; onSettings: () => void }) {
  const soundOn = usePrefs((s) => s.soundOn);
  const setPrefs = usePrefs((s) => s.set);
  const round = view.round > 0 && view.phase !== 'GAME_OVER' ? ` · ${view.phase === 'NIGHT' ? 'Night' : 'Day'} ${view.round}` : '';
  return (
    <header className="relative z-20 flex items-center justify-between gap-1.5 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="glass shrink-0 rounded-full px-2.5 py-1.5 font-display text-sm font-bold tracking-[0.2em] sm:px-3 sm:tracking-[0.3em]" aria-label={`Room code ${view.roomCode.split('').join(' ')}`}>
          {view.roomCode}
        </span>
        {view.me.isSpectator && (
          <span className="glass nf-ghost-badge flex h-10 items-center gap-1 rounded-full px-2.5 text-xs font-semibold" aria-label="You are a ghost">
            <GhostIcon size={14} /> <span className="hidden min-[420px]:inline">Ghost</span>
          </span>
        )}
      </div>
      <motion.span key={view.phase + view.round} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="hidden font-display text-sm font-semibold tracking-[0.2em] text-fg-muted uppercase sm:block">
        {PHASE_LABEL[view.phase]}
        {round}
      </motion.span>
      <div className="flex shrink-0 items-center gap-1.5">
        {view.phase !== 'LOBBY' && view.phase !== 'GAME_OVER' && view.phase !== 'ROLE_REVEAL' && <HoldToPeek view={view} />}
        <button onClick={() => setPrefs({ soundOn: !soundOn })} className="glass grid h-10 w-10 place-items-center rounded-full" aria-label={soundOn ? 'Mute sound' : 'Unmute sound'} aria-pressed={!soundOn}>
          <SoundIcon size={18} on={soundOn} />
        </button>
        <button onClick={onSettings} className="glass grid h-10 w-10 place-items-center rounded-full" aria-label="Settings">
          <GearIcon size={18} />
        </button>
      </div>
    </header>
  );
}

export function InstructionBanner({ view }: { view: PlayerView }) {
  const { title, text } = instructionFor(view);
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={title}
        initial={{ opacity: 0, y: -10, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: 6, filter: 'blur(6px)' }}
        transition={{ duration: 0.35 }}
        className="mx-auto mt-3 w-full max-w-md px-4 text-center"
      >
        <h1 className="font-display text-2xl font-bold tracking-wide text-fg sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-fg-muted">{text}</p>
      </motion.div>
    </AnimatePresence>
  );
}

/** Common frame for every in-room screen. */
export function GameShell({ view, children, footer, banner = true }: { view: PlayerView; children: ReactNode; footer?: ReactNode; banner?: boolean }) {
  const [settings, setSettings] = useState(false);
  const [help, setHelp] = useState(false);
  return (
    <div className="relative z-10 flex min-h-full flex-col">
      <TopBar view={view} onSettings={() => setSettings(true)} />
      {banner && <InstructionBanner view={view} />}
      <main className="flex flex-1 flex-col items-center justify-center px-3 py-3">{children}</main>
      {footer && (
        <footer className="sticky bottom-0 z-20 mx-auto w-full max-w-md pb-[max(1rem,env(safe-area-inset-bottom))] pl-4 pr-[5.25rem] pt-5 sm:static sm:px-4 sm:pb-6 sm:pt-2">
          {/* fade so content scrolling underneath stays out of the way */}
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-t from-black/75 via-black/50 to-transparent sm:hidden" />
          {footer}
        </footer>
      )}
      <Chat view={view} />
      <SettingsSheet
        open={settings}
        onClose={() => setSettings(false)}
        extra={
          <div className="grid gap-2">
            <Button variant="ghost" size="md" onClick={() => (setSettings(false), setHelp(true))}>
              How to play
            </Button>
            <Button variant="danger" size="md" onClick={() => (setSettings(false), api.leave())}>
              Leave room
            </Button>
          </div>
        }
      />
      <HowToPlaySheet open={help} onClose={() => setHelp(false)} />
    </div>
  );
}
