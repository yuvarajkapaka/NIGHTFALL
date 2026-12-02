import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { MAX_CHAT_LENGTH, type ChatChannel, type PlayerView } from '@nightfall/shared';
import { api, attempt } from '../net/api';
import { useGame } from '../store/useGame';
import { ChatIcon, CloseIcon } from './Icons';

const CHANNEL: Record<ChatChannel, { label: string; color: string }> = {
  DAY: { label: 'Village', color: '#E9D8A6' },
  MAFIA: { label: 'Mafia', color: '#D62839' },
  DEAD: { label: 'Ghosts', color: '#a5a5c8' },
  SYSTEM: { label: 'Narrator', color: '#F4A261' },
};

/** Which channel my message would go to (mirrors server rules, display only). */
function myChannel(v: PlayerView): { channel: ChatChannel | null; hint: string } {
  if (v.phase === 'LOBBY' || v.phase === 'GAME_OVER') return { channel: 'DAY', hint: 'Talk to everyone' };
  if (!v.me.alive) return { channel: 'DEAD', hint: 'Only ghosts can hear you' };
  if (v.phase === 'DEFENSE' && v.accusedId !== v.me.id) return { channel: null, hint: 'Silence. The accused is speaking.' };
  if (v.phase === 'DEFENSE') return { channel: 'DAY', hint: 'Plead your case to the village' };
  if (v.phase === 'NIGHT') return v.me.role === 'MAFIA' ? { channel: 'MAFIA', hint: 'Whisper to your partners' } : { channel: null, hint: 'The village sleeps…' };
  return { channel: 'DAY', hint: 'Talk to the village' };
}

export function Chat({ view }: { view: PlayerView }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const seen = useGame((s) => s.chatSeen);
  const markSeen = useGame((s) => s.markChatSeen);
  const list = useRef<HTMLDivElement>(null);
  const names = useMemo(() => Object.fromEntries(view.players.map((p) => [p.id, p.name])), [view.players]);
  const { channel, hint } = myChannel(view);
  const messages = view.chat;
  const lastSeq = messages[messages.length - 1]?.seq ?? -1;
  // Only other people's messages count; narrator lines and your own don't.
  const unread = open ? 0 : messages.filter((m) => m.seq > seen && m.channel !== 'SYSTEM' && m.fromId !== view.me.id).length;

  useEffect(() => {
    if (!open) return;
    markSeen(lastSeq);
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' });
  }, [open, lastSeq, markSeen]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    window.addEventListener('nf:open-chat', onOpen);
    return () => window.removeEventListener('nf:open-chat', onOpen);
  }, []);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    setText('');
    if (!(await attempt(api.chat(t)))) setText(t);
  };

  return (
    <>
      <motion.button
        onClick={() => setOpen(true)}
        whileTap={{ scale: 0.9 }}
        className="glass fixed bottom-4 right-4 z-30 grid h-14 w-14 place-items-center rounded-full text-fg safe-bottom"
        style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
        aria-label={`Open chat${unread > 0 ? `, ${unread} unread` : ''}`}
      >
        <ChatIcon size={24} />
        {unread > 0 && (
          <motion.span key={unread} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-mafia px-1 text-[11px] font-bold text-white">
            {unread > 9 ? '9+' : unread}
          </motion.span>
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.aside
            className="fixed inset-x-0 bottom-0 z-40 flex h-[70vh] flex-col rounded-t-3xl border-t border-white/10 text-ink sm:inset-x-auto sm:right-4 sm:bottom-4 sm:h-[560px] sm:w-[380px] sm:rounded-3xl sm:border"
            style={{ background: 'rgb(12 12 26 / 0.94)', backdropFilter: 'blur(16px)' }}
            initial={{ y: '100%', opacity: 0.6 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 34 }}
            aria-label="Chat"
          >
            <header className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <div>
                <h2 className="font-display text-lg font-bold">Chat</h2>
                <p className="text-xs" style={{ color: channel ? CHANNEL[channel].color : '#888' }}>
                  {hint}
                </p>
              </div>
              <button onClick={() => setOpen(false)} className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10" aria-label="Close chat">
                <CloseIcon size={20} />
              </button>
            </header>
            <div ref={list} className="flex-1 space-y-2 overflow-y-auto px-4 py-3" aria-live="polite">
              {messages.length === 0 && <p className="mt-8 text-center text-sm text-ink/40">No messages yet.</p>}
              {messages.map((m) => {
                const ch = CHANNEL[m.channel];
                const mine = m.fromId === view.me.id;
                if (m.channel === 'SYSTEM')
                  return (
                    <p key={m.id} className="py-1 text-center font-display text-xs tracking-wide" style={{ color: ch.color }}>
                      {m.text}
                    </p>
                  );
                return (
                  <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
                    <span className="mb-0.5 text-[11px] text-ink/50">
                      {mine ? 'You' : (names[m.fromId ?? ''] ?? '???')}
                      {m.channel !== 'DAY' && <span style={{ color: ch.color }}> · {ch.label}</span>}
                    </span>
                    <span
                      className="max-w-[85%] rounded-2xl px-3 py-2 text-sm break-words"
                      style={{ background: mine ? `${ch.color}30` : 'rgb(255 255 255 / 0.07)', border: `1px solid ${m.channel === 'DAY' ? 'transparent' : `${ch.color}55`}` }}
                    >
                      {m.text}
                    </span>
                  </motion.div>
                );
              })}
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-white/10 p-3 safe-bottom">
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={!channel}
                maxLength={MAX_CHAT_LENGTH}
                placeholder={channel ? `Message ${CHANNEL[channel].label.toLowerCase()}…` : view.phase === 'DEFENSE' ? 'Silence in court…' : 'Shh… the village sleeps'}
                aria-label="Message"
                className="min-h-12 flex-1 rounded-xl border border-white/10 bg-white/5 px-3 text-base text-ink placeholder:text-ink/35 focus:border-villager/60 focus:outline-none disabled:opacity-50"
              />
              <button type="submit" disabled={!channel || !text.trim()} className="min-h-12 rounded-xl bg-villager px-4 font-semibold text-charcoal disabled:opacity-40">
                Send
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}
