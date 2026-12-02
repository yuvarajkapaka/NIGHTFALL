// Pure calculations: who the Mafia kill, how votes tally, who wins.
import { SKIP, type VoteTarget, type Winner } from '@nightfall/shared';
import { pick } from './rng';
import type { Game, NightState, Player, Rng } from './types';

/** Picks with the most votes. Returns [] when there are no votes. */
function leaders<K extends string>(counts: Map<K, number>): K[] {
  let max = 0;
  let top: K[] = [];
  for (const [key, n] of counts) {
    if (n > max) {
      max = n;
      top = [key];
    } else if (n === max) {
      top.push(key);
    }
  }
  return top;
}

/** Mafia target: majority of the Mafia's picks; ties are broken at random. */
export function mafiaTarget(picks: Record<string, string>, rng: Rng): string | null {
  const counts = new Map<string, number>();
  for (const target of Object.values(picks)) counts.set(target, (counts.get(target) ?? 0) + 1);
  const top = leaders(counts);
  if (top.length === 0) return null;
  // Sort so the outcome depends only on the rng, not object insertion order.
  return top.length === 1 ? top[0] : pick([...top].sort(), rng);
}

export interface NightOutcome {
  targetId: string | null;
  killedId: string | null;
  savedSomeone: boolean;
}

export function resolveNight(night: NightState, rng: Rng): NightOutcome {
  const targetId = mafiaTarget(night.mafiaPicks, rng);
  const saved = targetId !== null && night.doctorSaveId === targetId;
  return { targetId, killedId: saved ? null : targetId, savedSomeone: saved };
}

export interface VoteOutcome {
  tally: Record<string, number>;
  eliminatedId: string | null;
  tie: boolean;
}

/** Most votes is eliminated. A tie (or "skip" leading) means no elimination. */
export function tallyVotes(votes: Record<string, VoteTarget>): VoteOutcome {
  const counts = new Map<string, number>();
  for (const target of Object.values(votes)) counts.set(target, (counts.get(target) ?? 0) + 1);
  const tally = Object.fromEntries(counts);
  const top = leaders(counts);
  if (top.length === 0) return { tally, eliminatedId: null, tie: false };
  if (top.length > 1) return { tally, eliminatedId: null, tie: true };
  return { tally, eliminatedId: top[0] === SKIP ? null : top[0], tie: false };
}

export const activePlayers = (g: Game): Player[] => g.players.filter((p) => !p.left);
export const livingPlayers = (g: Game): Player[] => g.players.filter((p) => p.alive && !p.left);

/** Villagers win when all Mafia are dead; Mafia win when Mafia >= everyone else alive. */
export function checkWin(g: Game): Winner | null {
  const living = livingPlayers(g);
  const mafia = living.filter((p) => p.role === 'MAFIA').length;
  const others = living.length - mafia;
  if (mafia === 0) return 'VILLAGE';
  if (mafia >= others) return 'MAFIA';
  return null;
}

export function winnerIdsFor(g: Game, winner: Winner, jesterId?: string | null): string[] {
  switch (winner) {
    case 'MAFIA':
      return g.players.filter((p) => p.role === 'MAFIA').map((p) => p.id);
    case 'VILLAGE':
      return g.players.filter((p) => p.role !== 'MAFIA' && p.role !== 'JESTER').map((p) => p.id);
    case 'JESTER':
      return jesterId ? [jesterId] : g.players.filter((p) => p.role === 'JESTER').map((p) => p.id);
  }
}
