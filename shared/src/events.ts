// ─────────────────────────────────────────────────────────────
// Socket.io event contract. Both sides import these maps so the
// event names and payloads can never drift apart.
// Clients send *intents*; the server validates and replies with
// a filtered PlayerView.
// ─────────────────────────────────────────────────────────────
import type { PlayerView, RoomSettings, Toast, VoteTarget } from './types';

export type Ack<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
export type AckFn<T = undefined> = (res: Ack<T>) => void;

export interface JoinOk {
  code: string;
  playerId: string;
  token: string;
}

export interface ClientToServerEvents {
  'room:create': (p: { name: string; token?: string; dev?: boolean }, ack: AckFn<JoinOk>) => void;
  'room:join': (p: { code: string; name: string; token?: string }, ack: AckFn<JoinOk>) => void;
  /** Reclaim an existing seat after a refresh / network drop. */
  'room:rejoin': (p: { code: string; token: string }, ack: AckFn<JoinOk>) => void;
  'room:leave': () => void;
  'room:settings': (p: Partial<RoomSettings>, ack?: AckFn) => void;
  'game:start': (ack?: AckFn) => void;
  'game:playAgain': (ack?: AckFn) => void;
  'role:ready': (ack?: AckFn) => void;
  'night:target': (p: { targetId: string | null }, ack?: AckFn) => void;
  'day:ready': (ack?: AckFn) => void;
  'vote:cast': (p: { targetId: VoteTarget | null }, ack?: AckFn) => void;
  'chat:send': (p: { text: string }, ack?: AckFn) => void;
  'dev:addBot': (ack?: AckFn) => void;
}

export interface ServerToClientEvents {
  'game:view': (view: PlayerView) => void;
  'game:toast': (toast: Toast) => void;
  'game:error': (p: { message: string }) => void;
}

/** Event name constants (handy for logs / tests). */
export const EVENTS = {
  ROOM_CREATE: 'room:create',
  ROOM_JOIN: 'room:join',
  ROOM_REJOIN: 'room:rejoin',
  ROOM_LEAVE: 'room:leave',
  ROOM_SETTINGS: 'room:settings',
  GAME_START: 'game:start',
  GAME_PLAY_AGAIN: 'game:playAgain',
  ROLE_READY: 'role:ready',
  NIGHT_TARGET: 'night:target',
  DAY_READY: 'day:ready',
  VOTE_CAST: 'vote:cast',
  CHAT_SEND: 'chat:send',
  DEV_ADD_BOT: 'dev:addBot',
  GAME_VIEW: 'game:view',
  GAME_TOAST: 'game:toast',
  GAME_ERROR: 'game:error',
} as const;
