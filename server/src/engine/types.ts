import type {
  ChatMessage,
  Investigation,
  NightResult,
  Phase,
  Role,
  RoomSettings,
  RoundRecord,
  VoteResult,
  VoteTarget,
  Winner,
} from '@nightfall/shared';

/** Server-only player record. `token` must NEVER leave the server. */
export interface Player {
  id: string;
  token: string;
  name: string;
  role: Role | null;
  alive: boolean;
  connected: boolean;
  isBot: boolean;
  ready: boolean;
  /** Role is public (died, was eliminated, or left mid-game). */
  revealed: boolean;
  /** Left the room mid-game; seat kept for the match summary. */
  left: boolean;
  /** When the player lost connection (null while connected). */
  disconnectedAt: number | null;
}

export interface NightState {
  /** mafiaId → targetId */
  mafiaPicks: Record<string, string>;
  doctorSaveId: string | null;
  detectiveTargetId: string | null;
}

export interface Game {
  code: string;
  dev: boolean;
  createdAt: number;
  hostId: string;
  phase: Phase;
  phaseEndsAt: number | null;
  /** Night number, starting at 1 for the first night. */
  round: number;
  settings: RoomSettings;
  /** Seat order = array order. */
  players: Player[];
  night: NightState;
  lastDoctorSaveId: string | null;
  investigations: (Investigation & { detectiveId: string })[];
  nightResult: NightResult | null;
  votes: Record<string, VoteTarget>;
  /** The vote leader on trial during DEFENSE (kept through VOTE_RESULTS). */
  accusedId: string | null;
  voteResult: VoteResult | null;
  winner: Winner | null;
  winnerIds: string[];
  history: RoundRecord[];
  chat: ChatMessage[];
  chatSeq: number;
}

/** Random source in [0, 1). Injected so the engine is deterministic in tests. */
export type Rng = () => number;

/** Everything impure the engine needs, passed in explicitly. */
export interface Ctx {
  now: number;
  rng: Rng;
}

export type Intent =
  | { type: 'START' }
  | { type: 'PLAY_AGAIN' }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<RoomSettings> }
  | { type: 'ROLE_READY' }
  | { type: 'NIGHT_TARGET'; targetId: string | null }
  | { type: 'DAY_READY' }
  | { type: 'VOTE'; targetId: VoteTarget | null }
  | { type: 'CHAT'; text: string };

export type Result = { ok: true; game: Game } | { ok: false; error: string };

export const ok = (game: Game): Result => ({ ok: true, game });
export const fail = (error: string): Result => ({ ok: false, error });
