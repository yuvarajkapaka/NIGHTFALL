// Global overlays: toasts, connection banner, screen-reader announcer, sheets.
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useGame } from '../store/useGame';
import { CloseIcon } from './Icons';

export function Toasts() {
  const toasts = useGame((s) => s.toasts);
  const dismiss = useGame((s) => s.dismissToast);
  useEffect(() => {
    if (!toasts.length) return;
    const t = setTimeout(() => dismiss(toasts[0].id), 3200);
    return () => clearTimeout(t);
  }, [toasts, dismiss]);

  const tone = (k: string) =>
    k === 'warn' || k === 'disconnect' ? 'border-l-mafia' : k === 'reconnect' || k === 'join' ? 'border-l-doctor' : 'border-l-villager';

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-3" aria-live="polite">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            onClick={() => dismiss(t.id)}
            className={`glass pointer-events-auto max-w-sm rounded-xl border-l-4 px-4 py-2.5 text-sm font-medium text-ink ${tone(t.kind)}`}
            style={{ background: 'rgb(11 11 26 / 0.82)' }}
            initial={{ opacity: 0, y: -24, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, x: 60, transition: { duration: 0.2 } }}
            transition={{ type: 'spring', stiffness: 420, damping: 30 }}
          >
            {t.text}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function ConnectionBanner() {
  const connection = useGame((s) => s.connection);
  const show = connection !== 'online';
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          role="status"
          className="fixed inset-x-0 bottom-0 z-50 flex items-center justify-center gap-2 bg-mafia/90 py-2 text-sm font-semibold text-white safe-bottom"
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
        >
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-white border-t-transparent" />
          {connection === 'connecting' ? 'Connecting…' : 'Connection lost. Reconnecting…'}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Announces text to screen readers (phase changes, results). */
export function LiveAnnouncer({ message }: { message: string }) {
  const [text, setText] = useState('');
  useEffect(() => {
    setText('');
    const t = setTimeout(() => setText(message), 120);
    return () => clearTimeout(t);
  }, [message]);
  return (
    <div className="sr-only" aria-live="assertive" aria-atomic="true">
      {text}
    </div>
  );
}

/** Bottom sheet (mobile) / centered modal (desktop) with focus handling. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden />
          <motion.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className="glass relative max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-5 text-ink outline-none safe-bottom sm:rounded-3xl"
            style={{ background: 'rgb(14 14 30 / 0.92)' }}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/20 sm:hidden" aria-hidden />
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-bold tracking-wide">{title}</h2>
              <button onClick={onClose} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10" aria-label="Close">
                <CloseIcon size={20} />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
