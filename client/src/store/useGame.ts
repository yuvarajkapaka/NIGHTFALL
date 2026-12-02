import { create } from 'zustand';
import type { PlayerView, Toast } from '@nightfall/shared';

export type Connection = 'connecting' | 'online' | 'reconnecting';

interface GameState {
  view: PlayerView | null;
  /** serverTime - clientTime, so countdowns match the server's clock. */
  clockOffset: number;
  connection: Connection;
  /** True while we try to restore a saved seat on page load. */
  restoring: boolean;
  toasts: Toast[];
  /** Highest chat seq the player has seen, for the room in `chatRoom`. */
  chatSeen: number;
  chatRoom: string | null;
  setView: (v: PlayerView | null) => void;
  setConnection: (c: Connection) => void;
  setRestoring: (r: boolean) => void;
  pushToast: (t: Omit<Toast, 'id'> & { id?: string }) => void;
  dismissToast: (id: string) => void;
  markChatSeen: (seq: number) => void;
}

const CHAT_SEEN_KEY = 'nightfall:chatSeen';

/** Last-seen chat seq survives reloads, but only for the same room. */
function loadChatSeen(room: string): number {
  try {
    const saved = JSON.parse(localStorage.getItem(CHAT_SEEN_KEY) ?? 'null') as { room: string; seq: number } | null;
    return saved?.room === room && typeof saved.seq === 'number' ? saved.seq : -1;
  } catch {
    return -1;
  }
}

let toastSeq = 0;

export const useGame = create<GameState>((set) => ({
  view: null,
  clockOffset: 0,
  connection: 'connecting',
  restoring: false,
  toasts: [],
  chatSeen: -1,
  chatRoom: null,
  setView: (view) =>
    set((s) => {
      if (!view) return { view: null };
      const room = view.roomCode === s.chatRoom ? {} : { chatRoom: view.roomCode, chatSeen: loadChatSeen(view.roomCode) };
      return { view, clockOffset: view.serverNow - Date.now(), ...room };
    }),
  setConnection: (connection) => set({ connection }),
  setRestoring: (restoring) => set({ restoring }),
  pushToast: (t) =>
    set((s) => ({ toasts: [...s.toasts.slice(-3), { ...t, id: t.id ?? `local-${toastSeq++}` }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  markChatSeen: (seq) =>
    set((s) => {
      if (seq <= s.chatSeen) return {};
      try {
        localStorage.setItem(CHAT_SEEN_KEY, JSON.stringify({ room: s.chatRoom, seq }));
      } catch {
        /* storage full or blocked: the badge just won't survive a reload */
      }
      return { chatSeen: seq };
    }),
}));

/** Server-synchronized "now". */
export const serverNow = () => Date.now() + useGame.getState().clockOffset;
