import { AnimatePresence, motion } from 'framer-motion';
import { useState, type FormEvent } from 'react';
import { MAX_NAME_LENGTH, ROOM_CODE_ALPHABET } from '@nightfall/shared';
import { Button } from '../components/Button';
import { HowToPlaySheet, SettingsSheet } from '../components/Sheets';
import { GearIcon } from '../components/Icons';
import { api } from '../net/api';
import { isDevMode, roomFromUrl } from '../net/session';
import { usePrefs } from '../store/usePrefs';

const TITLE = 'NIGHTFALL';

export function Landing() {
  const lastName = usePrefs((s) => s.lastName);
  const setPrefs = usePrefs((s) => s.set);
  const [name, setName] = useState(lastName);
  const [code, setCode] = useState(roomFromUrl());
  const [mode, setMode] = useState<'home' | 'join'>(roomFromUrl() ? 'join' : 'home');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [error, setError] = useState('');
  const [help, setHelp] = useState(false);
  const [settings, setSettings] = useState(false);
  const dev = isDevMode();

  const cleanCode = (raw: string) =>
    raw
      .toUpperCase()
      .split('')
      .filter((c) => ROOM_CODE_ALPHABET.includes(c))
      .join('')
      .slice(0, 4);

  const run = async (kind: 'create' | 'join') => {
    const n = name.trim();
    if (!n) return setError('Enter your name first.');
    if (kind === 'join' && code.length !== 4) return setError('Room codes have 4 letters.');
    setError('');
    setBusy(kind);
    setPrefs({ lastName: n });
    const res = kind === 'create' ? await api.create(n) : await api.join(code, n);
    setBusy(null);
    if (!res.ok) setError(res.error);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(mode === 'join' ? 'join' : 'create');
  };

  return (
    <div className="relative z-10 flex min-h-dvh flex-col items-center justify-center px-5 pb-10 pt-[max(4.5rem,env(safe-area-inset-top))] sm:py-10">
      <button onClick={() => setSettings(true)} className="glass absolute right-4 top-[max(1rem,env(safe-area-inset-top))] grid h-11 w-11 place-items-center rounded-full" aria-label="Settings">
        <GearIcon size={20} />
      </button>

      <header className="mb-10 text-center">
        <h1 className="whitespace-nowrap font-display text-[clamp(2.1rem,10.5vw,5.5rem)] font-extrabold leading-none tracking-[0.06em] text-ink sm:tracking-[0.12em]" aria-label={TITLE}>
          {TITLE.split('').map((ch, i) => (
            <motion.span
              key={i}
              aria-hidden
              className="inline-block"
              style={{ textShadow: '0 0 30px rgb(233 216 166 / 0.35), 0 6px 30px rgb(0 0 0 / 0.8)' }}
              initial={{ opacity: 0, y: 30, filter: 'blur(12px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ delay: 0.3 + i * 0.08, duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
            >
              {ch}
            </motion.span>
          ))}
        </h1>
        <motion.p className="mt-4 font-display text-[11px] tracking-[0.18em] text-villager/80 uppercase min-[400px]:text-sm sm:tracking-[0.3em]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.3, duration: 1 }}>
          The village sleeps. The Mafia hunts.
        </motion.p>
        {dev && <p className="mt-3 inline-block rounded-full bg-jester/30 px-3 py-1 text-xs font-semibold text-jester">DEV MODE · bots enabled</p>}
      </header>

      <motion.form
        onSubmit={submit}
        className="glass w-full max-w-sm space-y-4 rounded-3xl p-5"
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.1, duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
      >
        <label className="block">
          <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.2em] text-ink/60">Your name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_NAME_LENGTH}
            autoComplete="nickname"
            placeholder="e.g. Arjun"
            className="min-h-14 w-full rounded-2xl border border-white/10 bg-black/30 px-4 text-lg text-ink placeholder:text-ink/30 focus:border-villager/70 focus:outline-none"
          />
        </label>

        <AnimatePresence mode="wait" initial={false}>
          {mode === 'join' ? (
            <motion.div key="join" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="space-y-3 overflow-hidden">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold uppercase tracking-[0.2em] text-ink/60">Room code</span>
                <input
                  value={code}
                  onChange={(e) => setCode(cleanCode(e.target.value))}
                  inputMode="text"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="ABCD"
                  className="min-h-16 w-full rounded-2xl border border-white/10 bg-black/30 text-center font-display text-3xl font-bold tracking-[0.5em] text-villager placeholder:text-ink/20 focus:border-villager/70 focus:outline-none"
                  autoFocus
                />
              </label>
              <Button type="submit" className="w-full" loading={busy === 'join'}>
                Enter the village
              </Button>
              <button type="button" onClick={() => setMode('home')} className="w-full py-2 text-sm text-ink/60 hover:text-ink">
                ← Back
              </button>
            </motion.div>
          ) : (
            <motion.div key="home" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid gap-3">
              <Button type="submit" loading={busy === 'create'}>
                Create room
              </Button>
              <Button type="button" variant="ghost" onClick={() => setMode('join')}>
                Join room
              </Button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {error && (
            <motion.p role="alert" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: [8, -6, 4, 0] }} exit={{ opacity: 0 }} className="text-center text-sm font-medium text-[#ff8a95]">
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </motion.form>

      <motion.button onClick={() => setHelp(true)} className="mt-6 text-sm font-medium text-villager/80 underline-offset-4 hover:underline" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }}>
        How to play
      </motion.button>

      <HowToPlaySheet open={help} onClose={() => setHelp(false)} />
      <SettingsSheet open={settings} onClose={() => setSettings(false)} />
    </div>
  );
}
