// Typed Socket.io client. Components call these functions; they never
// touch the socket directly. Every call returns the server's Ack.
import { io, type Socket } from 'socket.io-client';
import type { Ack, ClientToServerEvents, JoinOk, RoomSettings, ServerToClientEvents, VoteTarget } from '@nightfall/shared';
import { useGame } from '../store/useGame';
import { clearSession, isDevMode, loadSession, saveSession, setRoomInUrl } from './session';

type ClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Game server origin when the page is hosted separately (e.g. a static CDN). */
const SERVER_URL = ((u?: string) => (u && !/^https?:\/\//.test(u) ? `https://${u}` : u || undefined))(import.meta.env.VITE_SERVER_URL);

export const socket: ClientSocket = io(SERVER_URL, {
  transports: ['websocket', 'polling'],
  reconnectionDelay: 500,
  reconnectionDelayMax: 3000,
});

const store = () => useGame.getState();

// Avoid flashing the landing page while a saved seat is being restored.
if (loadSession()) store().setRestoring(true);

socket.on('game:view', (view) => {
  store().setView(view);
  setRoomInUrl(view.roomCode);
});
socket.on('game:toast', (t) => store().pushToast(t));
socket.on('game:error', ({ message }) => store().pushToast({ kind: 'warn', text: message }));

socket.on('connect', () => {
  store().setConnection('online');
  void restoreSeat();
});
socket.on('disconnect', () => store().setConnection('reconnecting'));
socket.io.on('reconnect_attempt', () => store().setConnection('reconnecting'));

/** Emit with an ack, with a timeout so the UI never hangs. */
function call<T = undefined>(event: keyof ClientToServerEvents, ...args: unknown[]): Promise<Ack<T>> {
  return new Promise((resolve) => {
    if (!socket.connected) return resolve({ ok: false, error: 'Not connected. Retrying…' });
    (socket.timeout(8000) as any).emit(event, ...args, (err: unknown, res: Ack<T>) =>
      resolve(err ? { ok: false, error: 'The server did not respond.' } : res),
    );
  });
}

function onJoined(res: Ack<JoinOk>) {
  if (res.ok) saveSession(res.data);
  return res;
}

/** Reclaim a saved seat after refresh / reconnect. */
export async function restoreSeat() {
  const session = loadSession();
  if (!session) return;
  store().setRestoring(true);
  const res = await call<JoinOk>('room:rejoin', { code: session.code, token: session.token });
  store().setRestoring(false);
  if (!res.ok) {
    clearSession();
    store().setView(null);
    setRoomInUrl(null);
    store().pushToast({ kind: 'warn', text: res.error });
  }
}

export const api = {
  create: (name: string) =>
    call<JoinOk>('room:create', { name, dev: isDevMode() }).then(onJoined),
  join: (code: string, name: string) =>
    call<JoinOk>('room:join', { code, name, token: loadSession()?.token }).then(onJoined),
  leave: () => {
    socket.emit('room:leave');
    clearSession();
    store().setView(null);
    setRoomInUrl(null);
  },
  settings: (s: Partial<RoomSettings>) => call('room:settings', s),
  start: () => call('game:start'),
  playAgain: () => call('game:playAgain'),
  roleReady: () => call('role:ready'),
  nightTarget: (targetId: string | null) => call('night:target', { targetId }),
  dayReady: () => call('day:ready'),
  vote: (targetId: VoteTarget | null) => call('vote:cast', { targetId }),
  chat: (text: string) => call('chat:send', { text }),
  addBot: () => call('dev:addBot'),
};

/** Show an error toast for a failed ack. Returns whether it succeeded. */
export async function attempt(p: Promise<Ack<unknown>>): Promise<boolean> {
  const res = await p;
  if (!res.ok) store().pushToast({ kind: 'warn', text: res.error });
  return res.ok;
}
