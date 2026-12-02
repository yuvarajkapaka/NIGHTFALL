// ─────────────────────────────────────────────────────────────
// Core domain types shared by client and server.
// The server holds a full `Game`; clients only ever receive a
// filtered `PlayerView` produced by `viewFor(game, playerId)`.
// ─────────────────────────────────────────────────────────────

export type Role = 'MAFIA' | 'DOCTOR' | 'DETECTIVE' | 'VILLAGER' | 'JESTER';
/** A role as seen by a particular viewer. */
export type VisibleRole = Role | 'HIDDEN';

export type Phase =
  | 'LOBBY'
  | 'ROLE_REVEAL'
  | 'NIGHT'
  | 'NIGHT_RESULTS'
  | 'DISCUSSION'
  | 'VOTING'
  /** "Last words": the vote leader is on trial; votes can still change. */
  | 'DEFENSE'
  | 'VOTE_RESULTS'
  | 'GAME_OVER';

export type Winner = 'MAFIA' | 'VILLAGE' | 'JESTER';

/** What the current player can do right now. */
export type ActionKind = 'KILL' | 'SAVE' | 'INVESTIGATE' | 'VOTE' | 'READY' | null;

export type ChatChannel = 'DAY' | 'MAFIA' | 'DEAD' | 'SYSTEM';

/** Sentinel vote target meaning "no elimination". */
export const SKIP = 'skip' as const;
export type VoteTarget = string | typeof SKIP;

export interface RoomSettings {
  discussionSeconds: number;
  votingSeconds: number;
  nightSeconds: number;
  enableDoctor: boolean;
  enableDetective: boolean;
  enableJester: boolean;
  /** The vote leader gets a short defense before the verdict. */
  enableLastWords: boolean;
}

export interface PublicPlayer {
  id: string;
  name: string;
  seat: number;
  isHost: boolean;
  isBot: boolean;
  connected: boolean;
  alive: boolean;
  /** Role as visible to the viewer. */
  role: VisibleRole;
  /** Ready flag for ROLE_REVEAL / DISCUSSION. Public so players see who's waiting. */
  ready: boolean;
  /** True if this player has submitted a vote (VOTING). */
  hasVoted: boolean;
}

export interface NightResult {
  round: number;
  killedId: string | null;
  /** True when the Doctor protected the Mafia's target. The name is never revealed. */
  savedSomeone: boolean;
}

export interface VoteResult {
  round: number;
  tally: Record<string, number>; // targetId | 'skip' → count
  eliminatedId: string | null;
  tie: boolean;
}

export interface Investigation {
  round: number;
  targetId: string;
  isMafia: boolean;
}

/** One night + day cycle, used for the end-of-game match summary. */
export interface RoundRecord {
  round: number;
  mafiaTargetId: string | null;
  doctorSaveId: string | null;
  detectiveTargetId: string | null;
  detectiveFoundMafia: boolean | null;
  killedId: string | null;
  votes: Record<string, VoteTarget>;
  eliminatedId: string | null;
}

export interface ChatMessage {
  id: string;
  /** Monotonic per room (never reset, even on play again); used for unread counts. */
  seq: number;
  channel: ChatChannel;
  fromId: string | null;
  text: string;
  at: number;
}

/** Private night information; only filled in for the roles allowed to see it. */
export interface NightInfo {
  /** Your own pick this night. */
  myTargetId: string | null;
  /** Live picks of the Mafia team (Mafia + spectators only). mafiaId → targetId */
  mafiaPicks: Record<string, string> | null;
  /** The Doctor can't protect this player tonight (Doctor only). */
  blockedSaveId: string | null;
  /** Spectators see what the Doctor and Detective chose. */
  doctorSaveId: string | null;
  detectiveTargetId: string | null;
  /** Who still needs to act (count only, so roles don't leak). */
  pendingActors: number;
}

export interface PlayerView {
  roomCode: string;
  dev: boolean;
  serverNow: number;
  phase: Phase;
  phaseEndsAt: number | null;
  round: number;
  hostId: string;
  settings: RoomSettings;
  me: {
    id: string;
    name: string;
    role: Role | null;
    alive: boolean;
    isHost: boolean;
    isSpectator: boolean;
  };
  players: PublicPlayer[];
  actionKind: ActionKind;
  /** Who is on trial during DEFENSE (and its verdict); otherwise null. */
  accusedId: string | null;
  night: NightInfo | null;
  /** Detective only. */
  investigations: Investigation[];
  nightResult: NightResult | null;
  /** Votes are public: voterId → target. */
  votes: Record<string, VoteTarget>;
  voteResult: VoteResult | null;
  winner: Winner | null;
  winnerIds: string[];
  /** Full match timeline, only at GAME_OVER. */
  history: RoundRecord[] | null;
  chat: ChatMessage[];
}

export interface Toast {
  id: string;
  kind: 'join' | 'leave' | 'reconnect' | 'disconnect' | 'info' | 'warn';
  text: string;
}
