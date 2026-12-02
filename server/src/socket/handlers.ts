// Thin routing layer: validate payload shapes, translate events into
// engine intents, reply via ack. No game rules live here.
import { MAX_CHAT_LENGTH, type Ack } from '@nightfall/shared';
import type { Intent } from '../engine';
import type { GameSocket, IO, RoomManager } from '../rooms/RoomManager';
import { RateLimiter, clientIp } from './rateLimit';

type AnyAck = ((res: Ack<any>) => void) | undefined;

/** Run an async handler and always answer the ack (never crash the socket). */
function respond<T>(ack: AnyAck, socket: GameSocket, work: () => Promise<Ack<T>>) {
  work()
    .catch((err): Ack<T> => {
      console.error('[socket] handler error', err);
      return { ok: false, error: 'Something went wrong.' };
    })
    .then((res) => {
      if (typeof ack === 'function') ack(res);
      else if (!res.ok) socket.emit('game:error', { message: res.error });
    });
}

const str = (v: unknown, max = 64) => (typeof v === 'string' ? v.slice(0, max) : '');

/**
 * Limits are keyed by seat (room code + player id) once the socket has one, so
 * reconnecting or opening a second tab doesn't reset them. Room entry is also
 * limited per IP, generously enough for a whole friend group behind one Wi-Fi.
 */
export function registerHandlers(io: IO, rooms: RoomManager) {
  const events = new RateLimiter(40, 5_000);
  const chat = new RateLimiter(6, 5_000);
  const creates = new RateLimiter(10, 60_000);
  const entries = new RateLimiter(60, 60_000); // join + rejoin attempts (also slows code guessing)

  io.on('connection', (socket: GameSocket) => {
    const ip = clientIp(socket.handshake);
    const seatKey = () => {
      const { code, playerId } = socket.data;
      return code && playerId ? `seat:${code}:${playerId}` : `sock:${socket.id}`;
    };
    const tooFast = { ok: false as const, error: 'Slow down a little.' };

    const intent = (ack: AnyAck, build: () => Intent | string) =>
      respond(ack, socket, async () => {
        if (!events.allow(seatKey())) return tooFast;
        const i = build();
        return typeof i === 'string' ? { ok: false, error: i } : rooms.intent(socket, i);
      });

    socket.on('room:create', (p, ack) =>
      respond(ack, socket, async () =>
        creates.allow(`ip:${ip}`) ? rooms.create(socket, { name: str(p?.name), dev: p?.dev === true }) : tooFast,
      ),
    );
    socket.on('room:join', (p, ack) =>
      respond(ack, socket, async () =>
        !entries.allow(`ip:${ip}`)
          ? tooFast
          : rooms.join(socket, { code: str(p?.code, 8), name: str(p?.name), token: str(p?.token, 64) || undefined }),
      ),
    );
    socket.on('room:rejoin', (p, ack) =>
      respond(ack, socket, async () =>
        entries.allow(`ip:${ip}`) ? rooms.rejoin(socket, { code: str(p?.code, 8), token: str(p?.token, 64) }) : tooFast,
      ),
    );
    socket.on('room:leave', () => void rooms.leave(socket));

    socket.on('room:settings', (p, ack) =>
      intent(ack, () => (p && typeof p === 'object' ? { type: 'UPDATE_SETTINGS', settings: p } : 'Invalid settings.')),
    );
    socket.on('game:start', (ack) => intent(ack, () => ({ type: 'START' })));
    socket.on('game:playAgain', (ack) => intent(ack, () => ({ type: 'PLAY_AGAIN' })));
    socket.on('role:ready', (ack) => intent(ack, () => ({ type: 'ROLE_READY' })));
    socket.on('day:ready', (ack) => intent(ack, () => ({ type: 'DAY_READY' })));
    socket.on('night:target', (p, ack) =>
      intent(ack, () => {
        const t = p?.targetId;
        return t === null || typeof t === 'string' ? { type: 'NIGHT_TARGET', targetId: t } : 'Invalid target.';
      }),
    );
    socket.on('vote:cast', (p, ack) =>
      intent(ack, () => {
        const t = p?.targetId;
        return t === null || typeof t === 'string' ? { type: 'VOTE', targetId: t } : 'Invalid vote.';
      }),
    );
    socket.on('chat:send', (p, ack) =>
      intent(ack, () => (chat.allow(seatKey()) ? { type: 'CHAT', text: str(p?.text, MAX_CHAT_LENGTH) } : 'You are sending messages too fast.')),
    );
    socket.on('dev:addBot', (ack) =>
      respond(ack, socket, async () => (events.allow(seatKey()) ? rooms.addBot(socket) : tooFast)),
    );

    socket.on('disconnect', () => void rooms.disconnect(socket));
  });
}
