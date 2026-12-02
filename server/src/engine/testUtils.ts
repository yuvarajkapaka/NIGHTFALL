import type { Role } from '@nightfall/shared';
import { addPlayer, applyIntent, createGame } from './game';
import { seededRng } from './rng';
import type { Ctx, Game, Intent } from './types';

export const ctxAt = (now: number, seed = 1): Ctx => ({ now, rng: seededRng(seed) });

/** A lobby with players p0..p{n-1}; p0 is host. */
export function lobby(n: number, now = 0): Game {
  let g = createGame('ABCD', { id: 'p0', token: 't0', name: 'Player 0' }, ctxAt(now));
  for (let i = 1; i < n; i++) {
    const r = addPlayer(g, { id: `p${i}`, token: `t${i}`, name: `Player ${i}` });
    if (!r.ok) throw new Error(r.error);
    g = r.game;
  }
  return g;
}

export function act(g: Game, playerId: string, intent: Intent, now = 0): Game {
  const r = applyIntent(g, playerId, intent, ctxAt(now));
  if (!r.ok) throw new Error(`${playerId} ${intent.type}: ${r.error}`);
  return r.game;
}

/** Start a game, then overwrite the dealt roles with a known layout. */
export function startedWith(roles: Role[], now = 0): Game {
  let g = act(lobby(roles.length, now), 'p0', { type: 'START' }, now);
  g = structuredClone(g);
  g.players.forEach((p, i) => (p.role = roles[i]));
  return g;
}
