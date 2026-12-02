// Render's free plan puts the game server to sleep when nobody has played for a
// while; the first visitor then waits up to a minute. Instead of a bare
// "Connecting…", explain what's happening and show progress. Only shown before
// the very first successful connection of this page load.
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { useGame } from '../store/useGame';

const SHOW_AFTER_MS = 1500;
const GIVE_UP_S = 90;

export function WakeScreen() {
  const connection = useGame((s) => s.connection);
  const [everOnline, setEverOnline] = useState(connection === 'online');
  const [slow, setSlow] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (connection === 'online') setEverOnline(true);
  }, [connection]);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SHOW_AFTER_MS);
    return () => clearTimeout(t);
  }, []);

  const show = slow && !everOnline;
  useEffect(() => {
    if (!show) return;
    const start = Date.now() - SHOW_AFTER_MS;
    const i = setInterval(() => setElapsed((Date.now() - start) / 1000), 250);
    return () => clearInterval(i);
  }, [show]);

  // Eases toward full over ~a minute without ever claiming to be done.
  const progress = Math.min(0.97, 1 - Math.exp(-elapsed / 22));
  const stuck = elapsed > GIVE_UP_S;

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[65] flex flex-col items-center justify-center gap-5 px-8 text-center"
          style={{ background: 'radial-gradient(120% 80% at 50% 35%, rgb(18 32 46 / 0.92), rgb(4 7 12 / 0.97))', backdropFilter: 'blur(6px)' }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.6 } }}
          role="status"
          aria-live="polite"
        >
          {/* a little street lamp, flickering to life */}
          <svg viewBox="0 0 60 90" className="h-24 w-16" aria-hidden>
            <defs>
              <radialGradient id="wakeGlow">
                <stop offset="0%" stopColor="#ffd894" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#ffd894" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="wakeCone" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffcf7a" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#ffcf7a" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g className="nf-flicker" style={{ animationDuration: '2.6s' }}>
              <circle cx="38" cy="16" r="14" fill="url(#wakeGlow)" />
              <path d="M34 18h8l14 70H20z" fill="url(#wakeCone)" />
            </g>
            <path d="M14 88V14q0-6 8-6h12v5H22q-3 0-3 3v72z" fill="#9aa6b5" />
            <path d="M32 10h12l-2 8h-8z" fill="#9aa6b5" />
          </svg>

          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-ink">{stuck ? 'Still waking up…' : 'Waking up the city…'}</h2>
            <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-ink/65">
              {stuck
                ? 'This is taking longer than usual. Check your connection, or try again.'
                : 'The game server naps when nobody’s playing. The first visit takes up to a minute, then it’s instant.'}
            </p>
          </div>

          <div className="w-full max-w-xs">
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-[#ffcf7a] to-[#ff3355] transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
            </div>
            <p className="mt-2 text-xs tabular text-ink/45">{Math.floor(elapsed)}s</p>
          </div>

          {stuck && (
            <button onClick={() => location.reload()} className="min-h-11 rounded-xl border border-white/15 px-5 text-sm font-semibold text-ink hover:bg-white/5">
              Try again
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
