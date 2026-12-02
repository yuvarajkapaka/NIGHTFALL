// ─────────────────────────────────────────────────────────────
// The game engine: a pure finite state machine.
//
//   LOBBY → ROLE_REVEAL → NIGHT → NIGHT_RESULTS → DISCUSSION → VOTING → VOTE_RESULTS
//                           ▲          │ (win?)                              │ (win?)
//                           └──────────┴──────────── no winner ──────────────┘
//                                      └──────────► GAME_OVER ◄──────────────┘
//
// Every exported function takes a Game and returns a NEW Game (or an error).
// Time and randomness come in through `ctx`, so everything is deterministic
// and unit-testable without sockets or timers.
// ─────────────────────────────────────────────────────────────
import {
  DEFAULT_SETTINGS,
  MAX_CHAT_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MIN_PLAYERS,
  PHASE_SECONDS,
  SETTINGS_LIMITS,
  SKIP,
  type ChatChannel,
  type Phase,
  type RoomSettings,
  type VoteTarget,
  type Winner,
} from '@nightfall/shared';
import { dealRoles } from './roles';
import { activePlayers, checkWin, livingPlayers, resolveNight, tallyVotes, winnerIdsFor } from './resolve';
import { fail, ok, type Ctx, type Game, type Intent, type NightState, type Player, type Result } from './types';

/** When everyone has acted, the phase ends this long after the last action. */
export const EARLY_END_GRACE_MS = 2500;
/** A player disconnected longer than this no longer holds up the phase. */
export const DISCONNECT_GRACE_MS = 15_000;
const MAX_CHAT_HISTORY = 150;

const clone = <T>(x: T): T => structuredClone(x);
const emptyNight = (): NightState => ({ mafiaPicks: {}, doctorSaveId: null, detectiveTargetId: null });

// ── Lobby management ─────────────────────────────────────────

export interface NewPlayer {
  id: string;
  token: string;
  name: string;
  isBot?: boolean;
}

export function sanitizeName(raw: string): string {
  return raw
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

function uniqueName(g: Game, name: string): string {
  const taken = new Set(g.players.filter((p) => !p.left).map((p) => p.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) {
    const candidate = `${name.slice(0, MAX_NAME_LENGTH - 3)} ${n}`;
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
}

function makePlayer(np: NewPlayer, name: string): Player {
  return {
    id: np.id,
    token: np.token,
    name,
    role: null,
    alive: true,
    connected: !np.isBot,
    isBot: !!np.isBot,
    ready: false,
    revealed: false,
    left: false,
    disconnectedAt: null,
  };
}

export function createGame(code: string, host: NewPlayer, ctx: Ctx, opts: { dev?: boolean } = {}): Game {
  const name = sanitizeName(host.name) || 'Host';
  return {
    code,
    dev: !!opts.dev,
    createdAt: ctx.now,
    hostId: host.id,
    phase: 'LOBBY',
    phaseEndsAt: null,
    round: 0,
    settings: { ...DEFAULT_SETTINGS },
    players: [makePlayer(host, name)],
    night: emptyNight(),
    lastDoctorSaveId: null,
    investigations: [],
    nightResult: null,
    votes: {},
    accusedId: null,
    voteResult: null,
    winner: null,
    winnerIds: [],
    history: [],
    chat: [],
    chatSeq: 0,
  };
}

export function addPlayer(game: Game, np: NewPlayer): Result {
  if (game.phase !== 'LOBBY') return fail('This game has already started.');
  if (activePlayers(game).length >= MAX_PLAYERS) return fail(`The room is full (${MAX_PLAYERS} players).`);
  if (game.players.some((p) => p.id === np.id)) return fail('Already in the room.');
  const clean = sanitizeName(np.name);
  if (!clean) return fail('Please enter a name.');
  const g = clone(game);
  g.players.push(makePlayer(np, uniqueName(g, clean)));
  return ok(g);
}

export const findByToken = (g: Game, token: string): Player | undefined =>
  g.players.find((p) => p.token === token && !p.left);

export function setConnected(game: Game, playerId: string, connected: boolean, now: number): Game {
  const g = clone(game);
  const p = g.players.find((x) => x.id === playerId);
  if (p && !p.isBot) {
    if (connected) p.disconnectedAt = null;
    else if (p.connected || p.disconnectedAt === null) p.disconnectedAt = now;
    p.connected = connected;
  }
  return g;
}

/** Still expected to act: connected, a bot, or only briefly disconnected. */
export function isPresent(p: Player, now: number): boolean {
  return p.isBot || p.connected || p.disconnectedAt === null || now - p.disconnectedAt < DISCONNECT_GRACE_MS;
}

/** Hand the host role to the next connected human in seat order. */
function passHostDraft(g: Game): void {
  const n = g.players.length;
  const start = Math.max(0, g.players.findIndex((p) => p.id === g.hostId));
  const order = Array.from({ length: n }, (_, i) => g.players[(start + 1 + i) % n]);
  const next =
    order.find((p) => !p.left && !p.isBot && p.connected && p.id !== g.hostId) ??
    order.find((p) => !p.left && !p.isBot && p.id !== g.hostId);
  if (next) g.hostId = next.id;
}

export function passHost(game: Game): Game {
  const g = clone(game);
  passHostDraft(g);
  return g;
}

/** A player leaves for good. Mid-game they "flee the village" (die, role revealed). */
export function removePlayer(game: Game, playerId: string, ctx: Ctx): Game {
  const g = clone(game);
  const p = g.players.find((x) => x.id === playerId);
  if (!p || p.left) return game;

  if (g.phase === 'LOBBY') {
    if (g.hostId === playerId) passHostDraft(g); // before removal, so seat order is known
    g.players = g.players.filter((x) => x.id !== playerId);
    return g;
  }

  if (g.hostId === playerId) passHostDraft(g);
  p.left = true;
  p.connected = false;
  if (g.phase === 'GAME_OVER') return g;

  if (p.alive) {
    p.alive = false;
    p.revealed = true;
    addChatDraft(g, 'SYSTEM', null, `${p.name} fled the village.`, ctx);
  }
  delete g.night.mafiaPicks[p.id];
  delete g.votes[p.id];

  const winner = checkWin(g);
  if (winner) finish(g, winner, ctx);
  else maybeEndEarly(g, ctx);
  return g;
}

/** True when no human is connected — the room can be scheduled for cleanup. */
export const isAbandoned = (g: Game): boolean => !g.players.some((p) => !p.isBot && !p.left && p.connected);

// ── Phase machine ────────────────────────────────────────────

function phaseSeconds(g: Game, phase: Phase): number | null {
  switch (phase) {
    case 'ROLE_REVEAL':
      return PHASE_SECONDS.ROLE_REVEAL;
    case 'NIGHT':
      return g.settings.nightSeconds;
    case 'NIGHT_RESULTS':
      return PHASE_SECONDS.NIGHT_RESULTS;
    case 'DISCUSSION':
      return g.settings.discussionSeconds;
    case 'VOTING':
      return g.settings.votingSeconds;
    case 'DEFENSE':
      return PHASE_SECONDS.DEFENSE;
    case 'VOTE_RESULTS':
      return PHASE_SECONDS.VOTE_RESULTS;
    default:
      return null;
  }
}

function enterPhase(g: Game, phase: Phase, ctx: Ctx): void {
  g.phase = phase;
  const secs = phaseSeconds(g, phase);
  g.phaseEndsAt = secs === null ? null : ctx.now + secs * 1000;
  for (const p of g.players) p.ready = false;
  if (phase !== 'DEFENSE' && phase !== 'VOTE_RESULTS') g.accusedId = null;

  if (phase === 'NIGHT') {
    g.round += 1;
    g.night = emptyNight();
    g.nightResult = null;
    g.voteResult = null;
    g.votes = {};
  } else if (phase === 'DISCUSSION' || phase === 'VOTING') {
    g.votes = {};
    g.voteResult = null;
  }
  // If everyone still required is long gone, don't wait out the full timer.
  maybeEndEarly(g, ctx);
}

function finish(g: Game, winner: Winner, ctx: Ctx, jesterId?: string | null): void {
  g.winner = winner;
  g.winnerIds = winnerIdsFor(g, winner, jesterId);
  enterPhase(g, 'GAME_OVER', ctx);
}

const playerById = (g: Game, id: string | null | undefined) => (id ? g.players.find((p) => p.id === id) : undefined);

function kill(g: Game, id: string): void {
  const p = playerById(g, id);
  if (p) {
    p.alive = false;
    p.revealed = true;
  }
}

/** Performs the transition out of the current phase (mutates the draft). */
function advanceDraft(g: Game, ctx: Ctx): void {
  switch (g.phase) {
    case 'ROLE_REVEAL':
      return enterPhase(g, 'NIGHT', ctx);

    case 'NIGHT': {
      const outcome = resolveNight(g.night, ctx.rng);
      // A target who fled during the night can't be killed again.
      const victim = playerById(g, outcome.killedId);
      const killedId = victim?.alive ? victim.id : null;
      if (killedId) kill(g, killedId);
      g.lastDoctorSaveId = g.night.doctorSaveId;
      g.nightResult = { round: g.round, killedId, savedSomeone: outcome.savedSomeone };
      g.history.push({
        round: g.round,
        mafiaTargetId: outcome.targetId,
        doctorSaveId: g.night.doctorSaveId,
        detectiveTargetId: g.night.detectiveTargetId,
        detectiveFoundMafia: g.investigations.find((i) => i.round === g.round)?.isMafia ?? null,
        killedId,
        votes: {},
        eliminatedId: null,
      });
      addChatDraft(
        g,
        'SYSTEM',
        null,
        killedId
          ? `Dawn of day ${g.round}: ${victim!.name} was found dead.`
          : outcome.savedSomeone
            ? `Dawn of day ${g.round}: the Doctor saved someone tonight.`
            : `Dawn of day ${g.round}: everyone survived the night.`,
        ctx,
      );
      return enterPhase(g, 'NIGHT_RESULTS', ctx);
    }

    case 'NIGHT_RESULTS': {
      const winner = checkWin(g);
      return winner ? finish(g, winner, ctx) : enterPhase(g, 'DISCUSSION', ctx);
    }

    case 'DISCUSSION':
      return enterPhase(g, 'VOTING', ctx);

    case 'VOTING':
    case 'DEFENSE': {
      // Only count votes from, and for, players still alive.
      const valid: Record<string, VoteTarget> = {};
      for (const [voter, target] of Object.entries(g.votes)) {
        if (!playerById(g, voter)?.alive) continue;
        if (target !== SKIP && !playerById(g, target)?.alive) continue;
        valid[voter] = target;
      }
      const outcome = tallyVotes(valid);
      // A clear leader first gets their last words; votes stay open meanwhile.
      if (g.phase === 'VOTING' && g.settings.enableLastWords && outcome.eliminatedId) {
        g.accusedId = outcome.eliminatedId;
        addChatDraft(g, 'SYSTEM', null, `${playerById(g, outcome.eliminatedId)!.name} is on trial. Last words…`, ctx);
        return enterPhase(g, 'DEFENSE', ctx);
      }
      if (outcome.eliminatedId) kill(g, outcome.eliminatedId);
      g.voteResult = { round: g.round, ...outcome };
      const record = g.history.find((r) => r.round === g.round);
      if (record) {
        record.votes = valid;
        record.eliminatedId = outcome.eliminatedId;
      }
      const eliminated = playerById(g, outcome.eliminatedId);
      addChatDraft(
        g,
        'SYSTEM',
        null,
        eliminated
          ? `The village eliminated ${eliminated.name}.`
          : outcome.tie
            ? 'The vote was tied. No one was eliminated.'
            : 'The village chose to spare everyone today.',
        ctx,
      );
      return enterPhase(g, 'VOTE_RESULTS', ctx);
    }

    case 'VOTE_RESULTS': {
      const eliminated = playerById(g, g.voteResult?.eliminatedId);
      if (eliminated?.role === 'JESTER') return finish(g, 'JESTER', ctx, eliminated.id);
      const winner = checkWin(g);
      return winner ? finish(g, winner, ctx) : enterPhase(g, 'NIGHT', ctx);
    }

    case 'LOBBY':
    case 'GAME_OVER':
      return;
  }
}

/** Force the transition out of the current phase. */
export function advance(game: Game, ctx: Ctx): Game {
  const g = clone(game);
  advanceDraft(g, ctx);
  return g;
}

/** Called by the server's timer: advances only if the phase deadline has passed. */
export function tick(game: Game, ctx: Ctx): Game {
  if (game.phaseEndsAt === null || ctx.now < game.phaseEndsAt) return game;
  return advance(game, ctx);
}

/** Players who must act tonight (alive Mafia, Doctor, Detective). */
export function nightActors(g: Game): Player[] {
  return livingPlayers(g).filter((p) => p.role === 'MAFIA' || p.role === 'DOCTOR' || p.role === 'DETECTIVE');
}

export function hasActedTonight(g: Game, p: Player): boolean {
  if (p.role === 'MAFIA') return p.id in g.night.mafiaPicks;
  if (p.role === 'DOCTOR') return g.night.doctorSaveId !== null;
  if (p.role === 'DETECTIVE') return g.night.detectiveTargetId !== null;
  return true;
}

/** Everyone who must act this phase has acted (players gone past the grace period are skipped). */
export function phaseComplete(g: Game, now: number): boolean {
  const present = (ps: Player[]) => ps.filter((p) => isPresent(p, now));
  switch (g.phase) {
    case 'ROLE_REVEAL':
      return present(activePlayers(g)).every((p) => p.ready);
    case 'NIGHT':
      return present(nightActors(g)).every((p) => hasActedTonight(g, p));
    case 'DISCUSSION':
      return present(livingPlayers(g)).every((p) => p.ready);
    case 'VOTING':
      return present(livingPlayers(g)).every((p) => p.id in g.votes);
    case 'DEFENSE': {
      // Ends when the accused rests their case (or is gone).
      const a = playerById(g, g.accusedId);
      return !a || !a.alive || a.left || !isPresent(a, now) || a.ready;
    }
    default:
      return false;
  }
}

function maybeEndEarly(g: Game, ctx: Ctx): void {
  if (g.phaseEndsAt !== null && phaseComplete(g, ctx.now)) {
    g.phaseEndsAt = Math.min(g.phaseEndsAt, ctx.now + EARLY_END_GRACE_MS);
  }
}

/** Re-evaluate early phase end, e.g. once a disconnected player's grace period runs out. */
export function recheckPhase(game: Game, ctx: Ctx): Game {
  if (game.phaseEndsAt === null || !phaseComplete(game, ctx.now)) return game;
  const g = clone(game);
  maybeEndEarly(g, ctx);
  return g;
}

// ── Chat ─────────────────────────────────────────────────────

function addChatDraft(g: Game, channel: ChatChannel, fromId: string | null, text: string, ctx: Ctx): void {
  const seq = g.chatSeq++;
  g.chat.push({ id: `${g.code}-${seq}`, seq, channel, fromId, text, at: ctx.now });
  if (g.chat.length > MAX_CHAT_HISTORY) g.chat.splice(0, g.chat.length - MAX_CHAT_HISTORY);
}

/** Which channel a player's message goes to right now, or an error. */
function chatChannelFor(g: Game, me: Player): ChatChannel | string {
  if (g.phase === 'LOBBY' || g.phase === 'GAME_OVER') return 'DAY';
  if (!me.alive) return 'DEAD';
  if (g.phase === 'NIGHT') return me.role === 'MAFIA' ? 'MAFIA' : 'The village sleeps. Only the Mafia whisper at night.';
  if (g.phase === 'DEFENSE' && me.id !== g.accusedId) return 'Silence. Let the accused speak.';
  return 'DAY';
}

// ── Intents ──────────────────────────────────────────────────

const clampInt = (v: unknown, [lo, hi]: readonly [number, number], fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fallback;

type Handler<T extends Intent['type']> = (
  g: Game,
  me: Player,
  intent: Extract<Intent, { type: T }>,
  ctx: Ctx,
) => string | void;

const handlers: { [T in Intent['type']]: Handler<T> } = {
  UPDATE_SETTINGS(g, me, { settings }) {
    if (me.id !== g.hostId) return 'Only the host can change settings.';
    if (g.phase !== 'LOBBY') return 'Settings can only be changed in the lobby.';
    const s = g.settings;
    const next: RoomSettings = {
      discussionSeconds: clampInt(settings.discussionSeconds, SETTINGS_LIMITS.discussionSeconds, s.discussionSeconds),
      votingSeconds: clampInt(settings.votingSeconds, SETTINGS_LIMITS.votingSeconds, s.votingSeconds),
      nightSeconds: clampInt(settings.nightSeconds, SETTINGS_LIMITS.nightSeconds, s.nightSeconds),
      enableDoctor: typeof settings.enableDoctor === 'boolean' ? settings.enableDoctor : s.enableDoctor,
      enableDetective: typeof settings.enableDetective === 'boolean' ? settings.enableDetective : s.enableDetective,
      enableJester: typeof settings.enableJester === 'boolean' ? settings.enableJester : s.enableJester,
      enableLastWords: typeof settings.enableLastWords === 'boolean' ? settings.enableLastWords : s.enableLastWords,
    };
    g.settings = next;
  },

  START(g, me, _intent, ctx) {
    if (me.id !== g.hostId) return 'Only the host can start the game.';
    if (g.phase !== 'LOBBY') return 'The game has already started.';
    const players = activePlayers(g);
    if (players.length < MIN_PLAYERS) return `Need at least ${MIN_PLAYERS} players.`;
    if (players.length > MAX_PLAYERS) return `At most ${MAX_PLAYERS} players.`;
    const roles = dealRoles(players.map((p) => p.id), g.settings, ctx.rng);
    for (const p of players) {
      p.role = roles[p.id];
      p.alive = true;
      p.revealed = false;
    }
    Object.assign(g, {
      round: 0,
      night: emptyNight(),
      lastDoctorSaveId: null,
      investigations: [],
      nightResult: null,
      votes: {},
      voteResult: null,
      winner: null,
      winnerIds: [],
      history: [],
    });
    g.chat = g.chat.filter((m) => m.channel === 'DAY' || m.channel === 'SYSTEM');
    enterPhase(g, 'ROLE_REVEAL', ctx);
  },

  PLAY_AGAIN(g, me) {
    if (me.id !== g.hostId) return 'Only the host can restart.';
    if (g.phase !== 'GAME_OVER') return 'The game is not over yet.';
    g.players = g.players.filter((p) => !p.left && (p.connected || p.isBot));
    for (const p of g.players) Object.assign(p, { role: null, alive: true, ready: false, revealed: false });
    if (!g.players.some((p) => p.id === g.hostId)) passHostDraft(g);
    Object.assign(g, {
      phase: 'LOBBY',
      phaseEndsAt: null,
      round: 0,
      night: emptyNight(),
      lastDoctorSaveId: null,
      investigations: [],
      nightResult: null,
      votes: {},
      accusedId: null,
      voteResult: null,
      winner: null,
      winnerIds: [],
      history: [],
      chat: [],
    });
  },

  ROLE_READY(g, me) {
    if (g.phase !== 'ROLE_REVEAL') return 'Not the time for that.';
    me.ready = true;
  },

  NIGHT_TARGET(g, me, { targetId }) {
    if (g.phase !== 'NIGHT') return 'You can only act at night.';
    if (!me.alive) return 'The dead cannot act.';
    if (me.role !== 'MAFIA' && me.role !== 'DOCTOR' && me.role !== 'DETECTIVE') return 'You have no night action.';

    if (targetId === null) {
      if (me.role === 'DETECTIVE') return 'Your investigation is already underway.';
      if (me.role === 'MAFIA') delete g.night.mafiaPicks[me.id];
      if (me.role === 'DOCTOR') g.night.doctorSaveId = null;
      return;
    }

    const target = playerById(g, targetId);
    if (!target || !target.alive || target.left) return 'That player cannot be targeted.';

    switch (me.role) {
      case 'MAFIA':
        if (target.role === 'MAFIA') return 'You cannot target a fellow Mafia member.';
        g.night.mafiaPicks[me.id] = target.id;
        return;
      case 'DOCTOR':
        if (target.id === g.lastDoctorSaveId) return 'You cannot protect the same player two nights in a row.';
        g.night.doctorSaveId = target.id;
        return;
      case 'DETECTIVE':
        if (target.id === me.id) return 'You cannot investigate yourself.';
        if (g.night.detectiveTargetId) return 'You have already investigated someone tonight.';
        g.night.detectiveTargetId = target.id;
        g.investigations.push({ round: g.round, targetId: target.id, isMafia: target.role === 'MAFIA', detectiveId: me.id });
        return;
    }
  },

  DAY_READY(g, me) {
    if (g.phase === 'DEFENSE') {
      if (me.id !== g.accusedId) return 'Only the accused can rest their case.';
      me.ready = true;
      return;
    }
    if (g.phase !== 'DISCUSSION') return 'Not the time for that.';
    if (!me.alive) return 'The dead cannot vote.';
    me.ready = true;
  },

  VOTE(g, me, { targetId }) {
    if (g.phase !== 'VOTING' && g.phase !== 'DEFENSE') return 'Voting is not open.';
    if (!me.alive) return 'The dead cannot vote.';
    if (targetId === null) {
      delete g.votes[me.id];
      return;
    }
    if (targetId !== SKIP) {
      const target = playerById(g, targetId);
      if (!target || !target.alive || target.left) return 'That player cannot be voted for.';
      if (target.id === me.id) return 'You cannot vote for yourself.';
    }
    g.votes[me.id] = targetId;
  },

  CHAT(g, me, { text }, ctx) {
    const clean = String(text ?? '')
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .trim()
      .slice(0, MAX_CHAT_LENGTH);
    if (!clean) return 'Message is empty.';
    const channel = chatChannelFor(g, me);
    if (channel !== 'DAY' && channel !== 'MAFIA' && channel !== 'DEAD') return channel;
    addChatDraft(g, channel, me.id, clean, ctx);
  },
};

/** Validate and apply a player's intent. Never throws for bad input; returns an error instead. */
export function applyIntent(game: Game, playerId: string, intent: Intent, ctx: Ctx): Result {
  const handler = handlers[intent?.type] as Handler<Intent['type']> | undefined;
  if (!handler) return fail('Unknown action.');
  const g = clone(game);
  const me = g.players.find((p) => p.id === playerId && !p.left);
  if (!me) return fail('You are not in this room.');
  const error = handler(g, me, intent, ctx);
  if (error) return fail(error);
  maybeEndEarly(g, ctx);
  return ok(g);
}
