// ─────────────────────────────────────────────────────────────
// Anti-cheat: the ONLY way game state leaves the server.
// `viewFor` builds what one specific player is allowed to know.
// The full Game is never serialized to a client.
// ─────────────────────────────────────────────────────────────
import type { ActionKind, ChatMessage, NightInfo, PlayerView, PublicPlayer, VisibleRole } from '@nightfall/shared';
import { hasActedTonight, nightActors } from './game';
import type { Game, Player } from './types';

const CHAT_WINDOW = 100;

const isSpectator = (g: Game, p: Player) => g.phase !== 'LOBBY' && g.phase !== 'GAME_OVER' && !p.alive;

/** Can `viewer` see `target`'s true role? */
export function canSeeRole(g: Game, viewer: Player, target: Player): boolean {
  if (!target.role) return false;
  if (viewer.id === target.id) return true; // yourself
  if (g.phase === 'GAME_OVER') return true; // everything is revealed at the end
  if (target.revealed) return true; // died / eliminated / fled
  if (isSpectator(g, viewer)) return true; // the dead see all
  if (viewer.role === 'MAFIA' && target.role === 'MAFIA') return true; // Mafia know each other
  return false;
}

export function canSeeChat(g: Game, viewer: Player, msg: ChatMessage): boolean {
  switch (msg.channel) {
    case 'SYSTEM':
    case 'DAY':
      return true;
    case 'MAFIA':
      return viewer.role === 'MAFIA' || isSpectator(g, viewer) || g.phase === 'GAME_OVER';
    case 'DEAD':
      return isSpectator(g, viewer) || g.phase === 'GAME_OVER';
  }
}

function actionKindFor(g: Game, me: Player): ActionKind {
  switch (g.phase) {
    case 'ROLE_REVEAL':
      return me.ready ? null : 'READY';
    case 'NIGHT':
      if (!me.alive) return null;
      if (me.role === 'MAFIA') return 'KILL';
      if (me.role === 'DOCTOR') return 'SAVE';
      if (me.role === 'DETECTIVE') return 'INVESTIGATE';
      return null;
    case 'DISCUSSION':
      return me.alive && !me.ready ? 'READY' : null;
    case 'VOTING':
      return me.alive ? 'VOTE' : null;
    case 'DEFENSE':
      if (!me.alive) return null;
      return me.id === g.accusedId && !me.ready ? 'READY' : 'VOTE';
    default:
      return null;
  }
}

function nightInfoFor(g: Game, me: Player): NightInfo | null {
  if (g.phase !== 'NIGHT') return null;
  const spectator = isSpectator(g, me);
  const n = g.night;
  let myTargetId: string | null = null;
  if (me.alive) {
    if (me.role === 'MAFIA') myTargetId = n.mafiaPicks[me.id] ?? null;
    if (me.role === 'DOCTOR') myTargetId = n.doctorSaveId;
    if (me.role === 'DETECTIVE') myTargetId = n.detectiveTargetId;
  }
  return {
    myTargetId,
    mafiaPicks: (me.role === 'MAFIA' && me.alive) || spectator ? { ...n.mafiaPicks } : null,
    blockedSaveId: me.role === 'DOCTOR' && me.alive ? g.lastDoctorSaveId : null,
    doctorSaveId: spectator ? n.doctorSaveId : null,
    detectiveTargetId: spectator ? n.detectiveTargetId : null,
    pendingActors: spectator ? nightActors(g).filter((p) => !hasActedTonight(g, p)).length : 0,
  };
}

export function viewFor(g: Game, playerId: string, now: number = Date.now()): PlayerView {
  const me = g.players.find((p) => p.id === playerId);
  if (!me) throw new Error(`viewFor: unknown player ${playerId}`);

  const votesPublic = g.phase === 'VOTING' || g.phase === 'DEFENSE' || g.phase === 'VOTE_RESULTS';

  const players: PublicPlayer[] = g.players.map((p, seat) => ({
    id: p.id,
    name: p.name,
    seat,
    isHost: p.id === g.hostId,
    isBot: p.isBot,
    connected: p.connected || p.isBot,
    alive: p.alive,
    role: (canSeeRole(g, me, p) ? p.role! : 'HIDDEN') as VisibleRole,
    ready: p.ready,
    hasVoted: (g.phase === 'VOTING' || g.phase === 'DEFENSE') && p.id in g.votes,
  }));

  return {
    roomCode: g.code,
    dev: g.dev,
    serverNow: now,
    phase: g.phase,
    phaseEndsAt: g.phaseEndsAt,
    round: g.round,
    hostId: g.hostId,
    settings: { ...g.settings },
    me: {
      id: me.id,
      name: me.name,
      role: me.role,
      alive: me.alive,
      isHost: me.id === g.hostId,
      isSpectator: isSpectator(g, me),
    },
    players,
    actionKind: actionKindFor(g, me),
    accusedId: g.accusedId,
    night: nightInfoFor(g, me),
    investigations:
      me.role === 'DETECTIVE'
        ? g.investigations.filter((i) => i.detectiveId === me.id).map(({ round, targetId, isMafia }) => ({ round, targetId, isMafia }))
        : [],
    nightResult: g.nightResult ? { ...g.nightResult } : null,
    votes: votesPublic ? { ...g.votes } : {},
    voteResult: g.voteResult ? { ...g.voteResult, tally: { ...g.voteResult.tally } } : null,
    winner: g.winner,
    winnerIds: g.phase === 'GAME_OVER' ? [...g.winnerIds] : [],
    history: g.phase === 'GAME_OVER' ? structuredClone(g.history) : null,
    chat: g.chat.filter((m) => canSeeChat(g, me, m)).slice(-CHAT_WINDOW),
  };
}
