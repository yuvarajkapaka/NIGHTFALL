// ─────────────────────────────────────────────────────────────
// RoomManager: the impure shell around the pure engine.
// Owns sockets, timers, bots and persistence. Every change to a
// room goes through `mutate()`, which:
//   1. serializes access per room (no interleaved read-modify-write),
//   2. loads → transforms (pure engine) → saves,
//   3. re-syncs phase timers, bot actions and cleanup,
//   4. sends each connected player their own filtered view.
// ─────────────────────────────────────────────────────────────
import { randomBytes, randomUUID } from 'node:crypto';
import type { Server, Socket } from 'socket.io';
import type { Ack, ClientToServerEvents, JoinOk, ServerToClientEvents, Toast } from '@nightfall/shared';
import {
  DISCONNECT_GRACE_MS,
  addPlayer,
  applyIntent,
  createGame,
  findByToken,
  isAbandoned,
  passHost,
  recheckPhase,
  removePlayer,
  sanitizeName,
  setConnected,
  tick,
  viewFor,
  type Ctx,
  type Game,
  type Intent,
  type Result,
} from '../engine';
import { botDelayMs, botIntent, botName } from '../socket/bots';
import { normalizeCode, uniqueCode } from './roomCode';
import type { RoomStore } from './RoomStore';

export interface SocketData {
  code?: string;
  playerId?: string;
}
export type IO = Server<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;
export type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

export interface RoomManagerOptions {
  allowDev: boolean;
  /** Delete rooms with no connected humans after this long. */
  emptyRoomTtlMs: number;
  /** Drop a disconnected player from a LOBBY after this long. */
  lobbyDropMs: number;
  /** After this long disconnected mid-game: hand off host, stop waiting on the player. */
  disconnectGraceMs: number;
  now: () => number;
  rng: () => number;
}

export const DEFAULT_OPTIONS: RoomManagerOptions = {
  allowDev: true,
  emptyRoomTtlMs: 10 * 60_000,
  lobbyDropMs: 60_000,
  disconnectGraceMs: DISCONNECT_GRACE_MS + 250,
  now: () => Date.now(),
  rng: Math.random,
};

type Transform = (g: Game, ctx: Ctx) => Result | Game | null;
type Outcome = { ok: true; game: Game } | { ok: false; error: string };

const roomKey = (code: string) => `room:${code}`;
const seatKey = (code: string, playerId: string) => `${code}:${playerId}`;
const newPlayerId = () => `p_${randomBytes(6).toString('hex')}`;
const toastId = () => randomBytes(4).toString('hex');

export class RoomManager {
  private readonly opts: RoomManagerOptions;
  private locks = new Map<string, Promise<unknown>>();
  private phaseTimers = new Map<string, NodeJS.Timeout>();
  private cleanupTimers = new Map<string, NodeJS.Timeout>();
  private seatTimers = new Map<string, NodeJS.Timeout>();
  private botTimers = new Map<string, { stamp: string; timer: NodeJS.Timeout }>();
  /** seatKey → id of the socket currently controlling that seat */
  private seatSockets = new Map<string, string>();

  constructor(
    private io: IO,
    private store: RoomStore,
    opts: Partial<RoomManagerOptions> = {},
  ) {
    this.opts = { ...DEFAULT_OPTIONS, ...opts };
  }

  private ctx(): Ctx {
    return { now: this.opts.now(), rng: this.opts.rng };
  }

  // ── Core: serialized mutation ──────────────────────────────

  private withLock<T>(code: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(code) ?? Promise.resolve();
    const run = prev.then(fn, fn);
    const tail = run.catch(() => undefined);
    this.locks.set(code, tail);
    void tail.then(() => {
      if (this.locks.get(code) === tail) this.locks.delete(code);
    });
    return run;
  }

  async mutate(code: string, transform: Transform): Promise<Outcome> {
    return this.withLock(code, async () => {
      const game = await this.store.get(code);
      if (!game) return { ok: false as const, error: 'Room not found.' };
      const out = transform(game, this.ctx());
      if (out === null) return { ok: true as const, game };
      const next = 'ok' in out ? out : ({ ok: true, game: out } as const);
      if (!next.ok) return next;
      await this.store.set(next.game);
      await this.afterChange(next.game);
      return { ok: true as const, game: next.game };
    });
  }

  private async afterChange(g: Game): Promise<void> {
    this.syncPhaseTimer(g);
    this.syncBots(g);
    this.syncCleanup(g);
    await this.broadcast(g);
  }

  async broadcast(g: Game): Promise<void> {
    const now = this.opts.now();
    const sockets = await this.io.in(roomKey(g.code)).fetchSockets();
    for (const s of sockets) {
      const { code, playerId } = s.data;
      if (code !== g.code || !playerId) continue;
      if (!g.players.some((p) => p.id === playerId)) continue;
      s.emit('game:view', viewFor(g, playerId, now));
    }
  }

  private toast(code: string, kind: Toast['kind'], text: string, except?: GameSocket) {
    const toast: Toast = { id: toastId(), kind, text };
    (except ? except.to(roomKey(code)) : this.io.to(roomKey(code))).emit('game:toast', toast);
  }

  // ── Timers ─────────────────────────────────────────────────

  private syncPhaseTimer(g: Game) {
    clearTimeout(this.phaseTimers.get(g.code));
    this.phaseTimers.delete(g.code);
    if (g.phaseEndsAt === null) return;
    const delay = Math.max(0, g.phaseEndsAt - this.opts.now()) + 25;
    this.phaseTimers.set(
      g.code,
      setTimeout(() => void this.mutate(g.code, (game, ctx) => tick(game, ctx)), delay),
    );
  }

  private syncBots(g: Game) {
    const ctx = this.ctx();
    for (const bot of g.players) {
      if (!bot.isBot || bot.left) continue;
      const key = seatKey(g.code, bot.id);
      const stamp = `${g.phase}:${g.round}`;
      const existing = this.botTimers.get(key);
      if (existing?.stamp === stamp) continue;
      if (existing) clearTimeout(existing.timer);
      this.botTimers.delete(key);
      if (!botIntent(g, bot, ctx.rng)) continue;
      const timer = setTimeout(() => {
        this.botTimers.delete(key);
        void this.mutate(g.code, (game, c) => {
          const me = game.players.find((p) => p.id === bot.id);
          const intent = me && botIntent(game, me, c.rng);
          if (!intent) return null;
          const r = applyIntent(game, bot.id, intent, c);
          return r.ok ? r : null;
        });
      }, botDelayMs(g, ctx.rng));
      this.botTimers.set(key, { stamp, timer });
    }
  }

  private syncCleanup(g: Game) {
    const pending = this.cleanupTimers.get(g.code);
    if (!isAbandoned(g)) {
      clearTimeout(pending);
      this.cleanupTimers.delete(g.code);
      return;
    }
    if (pending) return;
    this.cleanupTimers.set(
      g.code,
      setTimeout(() => {
        void this.withLock(g.code, async () => {
          const game = await this.store.get(g.code);
          if (game && isAbandoned(game)) await this.deleteRoom(g.code);
          else this.cleanupTimers.delete(g.code);
        });
      }, this.opts.emptyRoomTtlMs),
    );
  }

  private async deleteRoom(code: string) {
    await this.store.delete(code);
    clearTimeout(this.phaseTimers.get(code));
    this.phaseTimers.delete(code);
    clearTimeout(this.cleanupTimers.get(code));
    this.cleanupTimers.delete(code);
    for (const [key, t] of this.botTimers) if (key.startsWith(`${code}:`)) (clearTimeout(t.timer), this.botTimers.delete(key));
    for (const [key, t] of this.seatTimers) if (key.startsWith(`${code}:`)) (clearTimeout(t), this.seatTimers.delete(key));
    for (const key of this.seatSockets.keys()) if (key.startsWith(`${code}:`)) this.seatSockets.delete(key);
  }

  private setSeatTimer(code: string, playerId: string, ms: number, fn: () => void) {
    this.clearSeatTimer(code, playerId);
    this.seatTimers.set(seatKey(code, playerId), setTimeout(fn, ms));
  }
  private clearSeatTimer(code: string, playerId: string) {
    const key = seatKey(code, playerId);
    clearTimeout(this.seatTimers.get(key));
    this.seatTimers.delete(key);
  }

  // ── Socket ↔ seat binding ──────────────────────────────────

  private attach(socket: GameSocket, code: string, playerId: string) {
    const key = seatKey(code, playerId);
    const previous = this.seatSockets.get(key);
    if (previous && previous !== socket.id) {
      // Same seat opened elsewhere (new tab / phone): the newest connection wins.
      const old = this.io.sockets.sockets.get(previous);
      if (old) {
        old.emit('game:error', { message: 'You opened this game somewhere else.' });
        old.leave(roomKey(code));
        old.data = {};
      }
    }
    socket.join(roomKey(code));
    socket.data = { code, playerId };
    this.seatSockets.set(key, socket.id);
    this.clearSeatTimer(code, playerId);
  }

  /** Detach a socket from whatever room it was in (without removing the player). */
  private detach(socket: GameSocket) {
    const { code, playerId } = socket.data;
    if (code) socket.leave(roomKey(code));
    if (code && playerId && this.seatSockets.get(seatKey(code, playerId)) === socket.id) {
      this.seatSockets.delete(seatKey(code, playerId));
    }
    socket.data = {};
  }

  // ── Public API used by socket handlers ─────────────────────

  async create(socket: GameSocket, p: { name: string; dev?: boolean }): Promise<Ack<JoinOk>> {
    const name = sanitizeName(String(p?.name ?? ''));
    if (!name) return { ok: false, error: 'Please enter a name.' };
    await this.leave(socket);
    const code = await uniqueCode((c) => this.store.has(c));
    const id = newPlayerId();
    const token = randomUUID();
    const game = createGame(code, { id, token, name }, this.ctx(), { dev: !!p?.dev && this.opts.allowDev });
    await this.withLock(code, async () => {
      await this.store.set(game);
      this.attach(socket, code, id);
      await this.afterChange(game);
    });
    return { ok: true, data: { code, playerId: id, token } };
  }

  async join(socket: GameSocket, p: { code: string; name: string; token?: string }): Promise<Ack<JoinOk>> {
    const code = normalizeCode(p?.code);
    if (!code) return { ok: false, error: 'Room codes are 4 letters.' };
    const existing = await this.store.get(code);
    if (!existing) return { ok: false, error: `Room ${code} doesn't exist.` };
    if (p.token && findByToken(existing, p.token)) return this.rejoin(socket, { code, token: p.token });

    const name = sanitizeName(String(p?.name ?? ''));
    if (!name) return { ok: false, error: 'Please enter a name.' };
    if (socket.data.code !== code) await this.leave(socket);
    const id = newPlayerId();
    const token = randomUUID();
    const res = await this.mutate(code, (g) => {
      const r = addPlayer(g, { id, token, name });
      if (r.ok) this.attach(socket, code, id);
      return r;
    });
    if (!res.ok) return res;
    const joined = res.game.players.find((x) => x.id === id)!;
    this.toast(code, 'join', `${joined.name} joined`, socket);
    return { ok: true, data: { code, playerId: id, token } };
  }

  async rejoin(socket: GameSocket, p: { code: string; token: string }): Promise<Ack<JoinOk>> {
    const code = normalizeCode(p?.code);
    if (!code || typeof p?.token !== 'string') return { ok: false, error: 'Invalid session.' };
    if (socket.data.code && socket.data.code !== code) await this.leave(socket);
    let wasDisconnected = false;
    let playerId = '';
    let name = '';
    const res = await this.mutate(code, (g, ctx) => {
      const me = findByToken(g, p.token);
      if (!me) return { ok: false, error: 'Your seat in this room is gone.' };
      wasDisconnected = !me.connected;
      playerId = me.id;
      name = me.name;
      this.attach(socket, code, me.id);
      return setConnected(g, me.id, true, ctx.now);
    });
    if (!res.ok) return res;
    if (wasDisconnected) this.toast(code, 'reconnect', `${name} reconnected`, socket);
    return { ok: true, data: { code, playerId, token: p.token } };
  }

  async leave(socket: GameSocket): Promise<void> {
    const { code, playerId } = socket.data;
    if (!code || !playerId) return;
    this.detach(socket);
    this.clearSeatTimer(code, playerId);
    let name = '';
    await this.mutate(code, (g, ctx) => {
      name = g.players.find((x) => x.id === playerId)?.name ?? '';
      return removePlayer(g, playerId, ctx);
    });
    if (name) this.toast(code, 'leave', `${name} left`);
  }

  async disconnect(socket: GameSocket): Promise<void> {
    const { code, playerId } = socket.data;
    if (!code || !playerId) return;
    if (this.seatSockets.get(seatKey(code, playerId)) !== socket.id) return; // superseded
    this.seatSockets.delete(seatKey(code, playerId));

    let name = '';
    const res = await this.mutate(code, (g, ctx) => {
      name = g.players.find((x) => x.id === playerId)?.name ?? '';
      return setConnected(g, playerId, false, ctx.now);
    });
    if (!res.ok) return;
    this.toast(code, 'disconnect', `${name} lost connection…`);

    const stillGone = (g: Game) => g.players.some((x) => x.id === playerId && !x.connected && !x.left);
    if (res.game.phase === 'LOBBY') {
      this.setSeatTimer(code, playerId, this.opts.lobbyDropMs, () => {
        void this.mutate(code, (g, ctx) => (g.phase === 'LOBBY' && stillGone(g) ? removePlayer(g, playerId, ctx) : null));
      });
    } else {
      // Mid-game: after the grace period, pass host if needed and stop waiting on this seat.
      this.setSeatTimer(code, playerId, this.opts.disconnectGraceMs, () => {
        void this.mutate(code, (g, ctx) => {
          if (!stillGone(g)) return null;
          return recheckPhase(g.hostId === playerId ? passHost(g) : g, ctx);
        });
      });
    }
  }

  async intent(socket: GameSocket, intent: Intent): Promise<Ack> {
    const { code, playerId } = socket.data;
    if (!code || !playerId) return { ok: false, error: 'You are not in a room.' };
    const res = await this.mutate(code, (g, ctx) => applyIntent(g, playerId, intent, ctx));
    return res.ok ? { ok: true, data: undefined } : res;
  }

  async addBot(socket: GameSocket): Promise<Ack> {
    const { code, playerId } = socket.data;
    if (!code || !playerId) return { ok: false, error: 'You are not in a room.' };
    const res = await this.mutate(code, (g, ctx) => {
      if (!g.dev || !this.opts.allowDev) return { ok: false, error: 'Bots are only available in dev rooms.' };
      return addPlayer(g, {
        id: newPlayerId(),
        token: randomUUID(),
        name: botName(g.players.map((x) => x.name), ctx.rng),
        isBot: true,
      });
    });
    return res.ok ? { ok: true, data: undefined } : res;
  }

  async roomCount() {
    return this.store.count();
  }

  /** Stop all timers (tests / graceful shutdown). */
  dispose() {
    for (const t of this.phaseTimers.values()) clearTimeout(t);
    for (const t of this.cleanupTimers.values()) clearTimeout(t);
    for (const t of this.seatTimers.values()) clearTimeout(t);
    for (const t of this.botTimers.values()) clearTimeout(t.timer);
  }
}
