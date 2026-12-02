import { describe, expect, it } from 'vitest';
import { advance, applyIntent, viewFor, type Game } from '../engine';
import { seededRng } from '../engine/rng';
import { act, lobby } from '../engine/testUtils';
import { botIntent } from './bots';

/** Play a whole game with every seat acting like a bot. */
function simulate(n: number, seed: number): Game {
  const rng = seededRng(seed);
  const ctx = { now: 0, rng };
  let g = act(lobby(n), 'p0', { type: 'START' });
  for (let step = 0; step < 500 && g.phase !== 'GAME_OVER'; step++) {
    for (const p of g.players) {
      const intent = botIntent(g, p, rng);
      if (intent) {
        const r = applyIntent(g, p.id, intent, ctx);
        if (!r.ok) throw new Error(`bot ${p.id} ${intent.type} rejected: ${r.error}`);
        g = r.game;
      }
      viewFor(g, p.id); // must never throw for any seat
    }
    g = advance(g, ctx);
  }
  return g;
}

describe('full-game simulation (fuzz)', () => {
  it('300 random games always reach GAME_OVER with a consistent winner', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const n = 5 + (seed % 8);
      const g = simulate(n, seed);
      expect(g.phase, `seed ${seed}`).toBe('GAME_OVER');
      expect(g.winner).not.toBeNull();
      expect(g.winnerIds.length).toBeGreaterThan(0);
      expect(g.history.length).toBeGreaterThan(0);
    }
  });
});
