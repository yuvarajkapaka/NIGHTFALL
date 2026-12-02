import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { ROLE_INFO } from '@nightfall/shared';
import { BACKGROUNDS } from '../fx/backgrounds';
import { ROLE_ORDER } from '../lib/roles';
import { usePrefs } from '../store/usePrefs';
import { Sheet } from './Overlays';
import { RoleCardFace } from './RoleCard';

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl px-2 py-2 hover:bg-white/5">
      <span>
        <span className="block font-medium">{label}</span>
        {hint && <span className="block text-sm text-ink/60">{hint}</span>}
      </span>
      <button
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${checked ? 'bg-doctor' : 'bg-white/15'}`}
      >
        <motion.span layout transition={{ type: 'spring', stiffness: 600, damping: 35 }} className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow ${checked ? 'right-1' : 'left-1'}`} />
      </button>
    </label>
  );
}

export function SettingsSheet({ open, onClose, extra }: { open: boolean; onClose: () => void; extra?: ReactNode }) {
  const prefs = usePrefs();
  return (
    <Sheet open={open} onClose={onClose} title="Settings">
      <div className="space-y-1">
        <Toggle label="Sound" hint="Effects and ambience" checked={prefs.soundOn} onChange={(v) => prefs.set({ soundOn: v })} />
        <Toggle label="Haptics" hint="Vibration on supported phones" checked={prefs.haptics} onChange={(v) => prefs.set({ haptics: v })} />
        <div className="px-2 pt-3">
          <span className="mb-2 block font-medium">Animations</span>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Animations">
            {(['system', 'full', 'reduced'] as const).map((m) => (
              <button
                key={m}
                role="radio"
                aria-checked={prefs.motion === m}
                onClick={() => prefs.set({ motion: m })}
                className={`min-h-11 rounded-xl border text-sm capitalize transition ${prefs.motion === m ? 'border-villager bg-villager/15 text-villager' : 'border-white/10 text-ink/70 hover:bg-white/5'}`}
              >
                {m === 'system' ? 'Auto' : m}
              </button>
            ))}
          </div>
        </div>
        <div className="px-2 pt-4">
          <span className="mb-2 block font-medium">Background</span>
          <div className="grid grid-cols-2 gap-2 min-[420px]:grid-cols-3" role="radiogroup" aria-label="Background">
            {BACKGROUNDS.map((b) => {
              const on = prefs.background === b.id;
              return (
                <button
                  key={b.id}
                  role="radio"
                  aria-checked={on}
                  onClick={() => prefs.set({ background: b.id })}
                  className={`overflow-hidden rounded-xl border text-left transition ${on ? 'border-villager ring-2 ring-villager/40' : 'border-white/10 hover:border-white/30'}`}
                >
                  <span className="block h-14 w-full" style={{ background: b.swatch }} aria-hidden />
                  <span className={`block px-2.5 pt-1.5 text-sm font-semibold ${on ? 'text-villager' : 'text-ink'}`}>{b.name}</span>
                  <span className="block px-2.5 pb-2 text-[11px] leading-tight text-ink/55">{b.blurb}</span>
                </button>
              );
            })}
          </div>
        </div>
        {extra && <div className="px-2 pt-5">{extra}</div>}
      </div>
    </Sheet>
  );
}

export function HowToPlaySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="How to play">
      <ol className="mb-5 space-y-2 text-sm leading-relaxed text-ink/85">
        <li><b className="text-villager">1. Night.</b> Everyone closes their eyes (phones down). The Mafia choose a victim, the Doctor protects someone, the Detective investigates.</li>
        <li><b className="text-dusk-1">2. Day.</b> The village learns who died. Discuss, accuse, defend, then vote. Most votes is eliminated; a tie spares everyone.</li>
        <li><b className="text-mafia">3. Win.</b> The village wins when every Mafia is gone. The Mafia win when they equal or outnumber the rest.</li>
        <li><b className="text-jester">4. The Jester.</b> Not Mafia, but plays like one. If the village votes the Jester out, the Jester alone wins and the game ends. Killed at night, the Jester just loses.</li>
      </ol>
      <p className="mb-3 text-xs uppercase tracking-[0.25em] text-ink/50">The roles</p>
      <div className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-3">
        {ROLE_ORDER.map((r) => (
          <div key={r} className="snap-center">
            <RoleCardFace role={r} width={190} />
            <p className="mt-2 w-[190px] text-center text-xs text-ink/60">{ROLE_INFO[r].goal}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-ink/50">5–6 players: 1 Mafia · 7–9: 2 Mafia · 10–12: 3 Mafia + the Jester. The dead become ghosts who see everything but can only talk to each other.</p>
    </Sheet>
  );
}
