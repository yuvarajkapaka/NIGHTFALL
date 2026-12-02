import { DEFAULT_SETTINGS, SKIP, type Role } from '@nightfall/shared';
import { describe, expect, it } from 'vitest';
import {
  DISCONNECT_GRACE_MS,
  EARLY_END_GRACE_MS,
  addPlayer,
  advance,
  applyIntent,
  checkWin,
  dealRoles,
  isPresent,
  mafiaTarget,
  removePlayer,
  recheckPhase,
  rolesFor,
  seededRng,
  setConnected,
  tallyVotes,
  tick,
  viewFor,
  type Game,
} from './index';
import { act, ctxAt, lobby, startedWith } from './testUtils';

const count = (roles: Role[], r: Role) => roles.filter((x) => x === r).length;

/** Fast-forward to NIGHT with a fixed role layout. */
function nightWith(roles: Role[]): Game {
  return advance(startedWith(roles), ctxAt(0));
}

const STD: Role[] = ['MAFIA', 'DOCTOR', 'DETECTIVE', 'VILLAGER', 'VILLAGER', 'VILLAGER'];
//                     p0       p1        p2           p3          p4          p5

describe('role assignment', () => {
  it.each([
    [5, 1, 0],
    [6, 1, 0],
    [7, 2, 0],
    [9, 2, 0],
    [10, 3, 1],
    [12, 3, 1],
  ])('%i players → %i mafia, %i jester', (n, mafia, jester) => {
    const roles = rolesFor(n, DEFAULT_SETTINGS);
    expect(roles).toHaveLength(n);
    expect(count(roles, 'MAFIA')).toBe(mafia);
    expect(count(roles, 'DOCTOR')).toBe(1);
    expect(count(roles, 'DETECTIVE')).toBe(1);
    expect(count(roles, 'JESTER')).toBe(jester);
    expect(count(roles, 'VILLAGER')).toBe(n - mafia - 2 - jester);
  });

  it('rejects invalid player counts', () => {
    expect(() => rolesFor(4, DEFAULT_SETTINGS)).toThrow();
    expect(() => rolesFor(13, DEFAULT_SETTINGS)).toThrow();
  });

  it('disabled roles become villagers', () => {
    const roles = rolesFor(10, { enableDoctor: false, enableDetective: true, enableJester: false });
    expect(count(roles, 'DOCTOR')).toBe(0);
    expect(count(roles, 'JESTER')).toBe(0);
    expect(count(roles, 'VILLAGER')).toBe(6);
  });

  it('deals every role exactly once and is deterministic for a seed', () => {
    const ids = Array.from({ length: 8 }, (_, i) => `p${i}`);
    const a = dealRoles(ids, DEFAULT_SETTINGS, seededRng(42));
    const b = dealRoles(ids, DEFAULT_SETTINGS, seededRng(42));
    expect(a).toEqual(b);
    expect(Object.values(a).sort()).toEqual(rolesFor(8, DEFAULT_SETTINGS).sort());
  });
});

describe('lobby', () => {
  it('only the host can start, and only with 5+ players', () => {
    expect(applyIntent(lobby(4), 'p0', { type: 'START' }, ctxAt(0))).toMatchObject({ ok: false });
    expect(applyIntent(lobby(5), 'p1', { type: 'START' }, ctxAt(0))).toMatchObject({ ok: false });
    const r = applyIntent(lobby(5), 'p0', { type: 'START' }, ctxAt(0));
    expect(r.ok && r.game.phase).toBe('ROLE_REVEAL');
  });

  it('caps the room at 12 and dedupes names', () => {
    const g = lobby(12);
    expect(addPlayer(g, { id: 'x', token: 'x', name: 'Late' }).ok).toBe(false);
    const r = addPlayer(lobby(2), { id: 'x', token: 'x', name: 'player 1' });
    expect(r.ok && r.game.players[2].name).toBe('player 1 2');
  });

  it('passes host to the next player when the host leaves', () => {
    const g = removePlayer(lobby(3), 'p0', ctxAt(0));
    expect(g.hostId).toBe('p1');
    expect(g.players).toHaveLength(2);
  });

  it('clamps settings and restricts them to the host', () => {
    expect(applyIntent(lobby(5), 'p1', { type: 'UPDATE_SETTINGS', settings: { nightSeconds: 30 } }, ctxAt(0)).ok).toBe(false);
    const g = act(lobby(5), 'p0', { type: 'UPDATE_SETTINGS', settings: { discussionSeconds: 9999, enableJester: false } });
    expect(g.settings.discussionSeconds).toBe(300);
    expect(g.settings.enableJester).toBe(false);
  });
});

describe('state machine', () => {
  it('rejects actions outside their phase', () => {
    const g = startedWith(STD); // ROLE_REVEAL
    expect(applyIntent(g, 'p0', { type: 'NIGHT_TARGET', targetId: 'p3' }, ctxAt(0)).ok).toBe(false);
    expect(applyIntent(g, 'p0', { type: 'VOTE', targetId: 'p3' }, ctxAt(0)).ok).toBe(false);
  });

  it('timers only advance after phaseEndsAt', () => {
    const g = startedWith(STD);
    expect(tick(g, ctxAt(g.phaseEndsAt! - 1))).toBe(g);
    expect(tick(g, ctxAt(g.phaseEndsAt!)).phase).toBe('NIGHT');
  });

  it('ends a phase early once everyone has acted', () => {
    let g = startedWith(STD);
    for (const p of g.players) g = act(g, p.id, { type: 'ROLE_READY' }, 1000);
    expect(g.phaseEndsAt).toBe(1000 + EARLY_END_GRACE_MS);
  });

  it('a briefly disconnected actor still holds the night open', () => {
    let g = nightWith(STD);
    const t0 = g.phaseEndsAt! - 30_000;
    g = setConnected(g, 'p2', false, t0); // Detective drops
    g = act(g, 'p0', { type: 'NIGHT_TARGET', targetId: 'p3' }, t0 + 1000);
    g = act(g, 'p1', { type: 'NIGHT_TARGET', targetId: 'p4' }, t0 + 1000);
    const before = g.phaseEndsAt;
    expect(recheckPhase(g, ctxAt(t0 + DISCONNECT_GRACE_MS - 1))).toBe(g);
    expect(g.phaseEndsAt).toBe(before);
  });

  it('an actor gone past the grace period no longer stalls the night', () => {
    let g = nightWith(STD);
    const t0 = g.phaseEndsAt! - 50_000;
    g = setConnected(g, 'p2', false, t0);
    g = act(g, 'p0', { type: 'NIGHT_TARGET', targetId: 'p3' }, t0 + 1000);
    g = act(g, 'p1', { type: 'NIGHT_TARGET', targetId: 'p4' }, t0 + 1000);
    const later = t0 + DISCONNECT_GRACE_MS;
    g = recheckPhase(g, ctxAt(later));
    expect(g.phaseEndsAt).toBe(later + EARLY_END_GRACE_MS);
  });

  it('acting after the grace period ends the phase early straight away', () => {
    let g = nightWith(STD);
    const t0 = g.phaseEndsAt! - 50_000;
    g = setConnected(g, 'p2', false, t0);
    const later = t0 + DISCONNECT_GRACE_MS + 1000;
    g = act(g, 'p0', { type: 'NIGHT_TARGET', targetId: 'p3' }, later);
    g = act(g, 'p1', { type: 'NIGHT_TARGET', targetId: 'p4' }, later);
    expect(g.phaseEndsAt).toBe(later + EARLY_END_GRACE_MS);
  });

  it('reconnecting clears the disconnect clock; bots are always present', () => {
    let g = nightWith(STD);
    g = setConnected(g, 'p3', false, 0);
    expect(g.players[3].disconnectedAt).toBe(0);
    expect(isPresent(g.players[3], DISCONNECT_GRACE_MS)).toBe(false);
    g = setConnected(g, 'p3', false, 5000); // repeat disconnect keeps the original time
    expect(g.players[3].disconnectedAt).toBe(0);
    g = setConnected(g, 'p3', true, 9000);
    expect(g.players[3].disconnectedAt).toBeNull();
    expect(isPresent(g.players[3], 10 ** 9)).toBe(true);
    const bot = { ...g.players[4], isBot: true, connected: false, disconnectedAt: 0 };
    expect(isPresent(bot, 10 ** 9)).toBe(true);
  });

  it('a long-gone voter does not block voting', () => {
    let g = nightWith(STD);
    g = advance(advance(advance(g, ctxAt(0)), ctxAt(0)), ctxAt(0)); // → VOTING
    expect(g.phase).toBe('VOTING');
    const t = g.phaseEndsAt! - 40_000;
    g = setConnected(g, 'p5', false, t - DISCONNECT_GRACE_MS);
    for (const id of ['p0', 'p1', 'p2', 'p3', 'p4']) g = act(g, id, { type: 'VOTE', targetId: SKIP }, t);
    expect(g.phaseEndsAt).toBe(t + EARLY_END_GRACE_MS);
  });

  it('walks a full round: night → dawn → discussion → voting → results → night', () => {
    let g = nightWith(STD);
    expect(g.round).toBe(1);
    g = act(g, 'p0', { type: 'NIGHT_TARGET', targetId: 'p3' });
    g = act(g, 'p1', { type: 'NIGHT_TARGET', targetId: 'p4' });
    g = act(g, 'p2', { type: 'NIGHT_TARGET', targetId: 'p5' });
    g = advance(g, ctxAt(0));
    expect(g.phase).toBe('NIGHT_RESULTS');
    expect(g.nightResult).toMatchObject({ killedId: 'p3', savedSomeone: false });
    g = advance(g, ctxAt(0));
    expect(g.phase).toBe('DISCUSSION');
    g = advance(g, ctxAt(0));
    expect(g.phase).toBe('VOTING');
    g = advance(g, ctxAt(0)); // nobody voted
    expect(g.phase).toBe('VOTE_RESULTS');
    expect(g.voteResult?.eliminatedId).toBeNull();
    g = advance(g, ctxAt(0));
    expect(g.phase).toBe('NIGHT');
    expect(g.round).toBe(2);
  });
});

describe('night resolution', () => {
  it('mafia majority wins; ties are broken randomly among the tied', () => {
    expect(mafiaTarget({ a: 'x', b: 'x', c: 'y' }, seededRng(1))).toBe('x');
    const seen = new Set<string | null>();
    for (let s = 0; s < 50; s++) seen.add(mafiaTarget({ a: 'x', b: 'y' }, seededRng(s)));
    expect(seen).toEqual(new Set(['x', 'y']));
    expect(mafiaTarget({}, seededRng(1))).toBeNull();
  });

  it('the doctor saves the target', () => {
    let g = nightWith(STD);
    g = act(g, 'p0', { type: 'NIGHT_TARGET', targetId: 'p3' });
    g = act(g, 'p1', { type: 'NIGHT_TARGET', targetId: 'p3' });
    g = advance(g, ctxAt(0));
    expect(g.nightResult).toMatchObject({ killedId: null, savedSomeone: true });
    expect(g.players[3].alive).toBe(true);
  });

  it('the doctor cannot save the same person two nights in a row', () => {
    let g = nightWith(STD);
    g = act(g, 'p1', { type: 'NIGHT_TARGET', targetId: 'p4' });
    for (let i = 0; i < 5; i++) g = advance(g, ctxAt(0)); // → NIGHT 2
    expect(g.phase).toBe('NIGHT');
    expect(applyIntent(g, 'p1', { type: 'NIGHT_TARGET', targetId: 'p4' }, ctxAt(0)).ok).toBe(false);
    expect(applyIntent(g, 'p1', { type: 'NIGHT_TARGET', targetId: 'p1' }, ctxAt(0)).ok).toBe(true);
  });

  it('mafia cannot target mafia; detective cannot investigate self or twice', () => {
    let g = nightWith(['MAFIA', 'MAFIA', 'DOCTOR', 'DETECTIVE', 'VILLAGER', 'VILLAGER', 'VILLAGER']);
    expect(applyIntent(g, 'p0', { type: 'NIGHT_TARGET', targetId: 'p1' }, ctxAt(0)).ok).toBe(false);
    expect(applyIntent(g, 'p3', { type: 'NIGHT_TARGET', targetId: 'p3' }, ctxAt(0)).ok).toBe(false);
    g = act(g, 'p3', { type: 'NIGHT_TARGET', targetId: 'p0' });
    expect(g.investigations).toEqual([{ round: 1, targetId: 'p0', isMafia: true, detectiveId: 'p3' }]);
    expect(applyIntent(g, 'p3', { type: 'NIGHT_TARGET', targetId: 'p4' }, ctxAt(0)).ok).toBe(false);
  });

  it('villagers and the dead cannot act at night', () => {
    const g = nightWith(STD);
    expect(applyIntent(g, 'p3', { type: 'NIGHT_TARGET', targetId: 'p4' }, ctxAt(0)).ok).toBe(false);
    const dead = structuredClone(g);
    dead.players[1].alive = false;
    expect(applyIntent(dead, 'p1', { type: 'NIGHT_TARGET', targetId: 'p4' }, ctxAt(0)).ok).toBe(false);
  });
});

describe('vote counting', () => {
  it('most votes is eliminated', () => {
    expect(tallyVotes({ a: 'x', b: 'x', c: 'y' })).toMatchObject({ eliminatedId: 'x', tie: false });
  });
  it('a tie means no elimination', () => {
    expect(tallyVotes({ a: 'x', b: 'y' })).toMatchObject({ eliminatedId: null, tie: true });
  });
  it('skip leading means no elimination', () => {
    expect(tallyVotes({ a: SKIP, b: SKIP, c: 'x' })).toMatchObject({ eliminatedId: null, tie: false });
  });
  it('no votes means no elimination', () => {
    expect(tallyVotes({})).toMatchObject({ eliminatedId: null, tie: false });
  });

  it('validates voters and targets', () => {
    let g = nightWith(STD);
    g = advance(advance(advance(g, ctxAt(0)), ctxAt(0)), ctxAt(0)); // → VOTING (nobody died)
    expect(g.phase).toBe('VOTING');
    expect(applyIntent(g, 'p3', { type: 'VOTE', targetId: 'p3' }, ctxAt(0)).ok).toBe(false);
    expect(applyIntent(g, 'p3', { type: 'VOTE', targetId: 'nobody' }, ctxAt(0)).ok).toBe(false);
    g = act(g, 'p3', { type: 'VOTE', targetId: 'p0' });
    g = act(g, 'p3', { type: 'VOTE', targetId: 'p4' }); // change of mind
    expect(g.votes.p3).toBe('p4');
  });
});

describe('win conditions', () => {
  it('village wins when all mafia are dead', () => {
    const g = startedWith(STD);
    g.players[0].alive = false;
    expect(checkWin(g)).toBe('VILLAGE');
  });

  it('mafia win at parity', () => {
    const g = startedWith(STD);
    for (const i of [1, 2, 3, 4]) g.players[i].alive = false; // 1 mafia vs 1 villager
    expect(checkWin(g)).toBe('MAFIA');
  });

  it('voting out the mafia ends the game for the village', () => {
    let g = advance(advance(advance(nightWith(STD), ctxAt(0)), ctxAt(0)), ctxAt(0)); // VOTING
    for (const id of ['p1', 'p2', 'p3', 'p4', 'p5']) g = act(g, id, { type: 'VOTE', targetId: 'p0' });
    g = advance(g, ctxAt(0)); // last words
    expect(g.phase).toBe('DEFENSE');
    g = advance(g, ctxAt(0));
    expect(g.voteResult?.eliminatedId).toBe('p0');
    g = advance(g, ctxAt(0));
    expect(g.phase).toBe('GAME_OVER');
    expect(g.winner).toBe('VILLAGE');
    expect(g.winnerIds.sort()).toEqual(['p1', 'p2', 'p3', 'p4', 'p5']);
    expect(g.history[0]).toMatchObject({ round: 1, eliminatedId: 'p0' });
  });

  it('the jester wins alone if voted out', () => {
    const roles: Role[] = ['MAFIA', 'MAFIA', 'MAFIA', 'DOCTOR', 'DETECTIVE', 'JESTER', 'VILLAGER', 'VILLAGER', 'VILLAGER', 'VILLAGER'];
    let g = advance(advance(advance(nightWith(roles), ctxAt(0)), ctxAt(0)), ctxAt(0));
    for (const id of ['p0', 'p1', 'p2', 'p3']) g = act(g, id, { type: 'VOTE', targetId: 'p5' });
    g = advance(advance(advance(g, ctxAt(0)), ctxAt(0)), ctxAt(0)); // last words → verdict → game over
    expect(g.winner).toBe('JESTER');
    expect(g.winnerIds).toEqual(['p5']);
  });

  it('a mafia night kill reaching parity ends the game at dawn', () => {
    let g = nightWith(['MAFIA', 'DOCTOR', 'DETECTIVE', 'VILLAGER', 'VILLAGER']);
    g.players[3].alive = false; // 1 mafia vs 3 others
    g.players[4].alive = false; // 1 mafia vs 2 others
    g = act(g, 'p0', { type: 'NIGHT_TARGET', targetId: 'p1' });
    g = advance(advance(g, ctxAt(0)), ctxAt(0));
    expect(g.winner).toBe('MAFIA');
  });

  it('a player leaving mid-game can end it', () => {
    const g = removePlayer(nightWith(STD), 'p0', ctxAt(0));
    expect(g.phase).toBe('GAME_OVER');
    expect(g.winner).toBe('VILLAGE');
  });

  it('play again resets to the lobby with the same players', () => {
    let g = removePlayer(nightWith(STD), 'p0', ctxAt(0));
    g = act(g, g.hostId, { type: 'PLAY_AGAIN' });
    expect(g.phase).toBe('LOBBY');
    expect(g.players).toHaveLength(5);
    expect(g.players.every((p) => p.alive && p.role === null)).toBe(true);
  });

  it('chat seq keeps rising across play again (clients track unread by it)', () => {
    let g = removePlayer(nightWith(STD), 'p0', ctxAt(0)); // adds a SYSTEM message
    const before = Math.max(...g.chat.map((m) => m.seq));
    g = act(g, g.hostId, { type: 'PLAY_AGAIN' });
    expect(g.chat).toHaveLength(0);
    g = act(g, g.hostId, { type: 'CHAT', text: 'again!' });
    expect(g.chat[0].seq).toBeGreaterThan(before);
  });
});

describe('last words (defense)', () => {
  /** VOTING with p3 the clear leader (3 votes vs 1). */
  function accuse(): Game {
    let g = advance(advance(advance(nightWith(STD), ctxAt(0)), ctxAt(0)), ctxAt(0));
    for (const id of ['p0', 'p1', 'p2']) g = act(g, id, { type: 'VOTE', targetId: 'p3' });
    g = act(g, 'p3', { type: 'VOTE', targetId: 'p0' });
    return advance(g, ctxAt(0));
  }

  it('puts the vote leader on trial before the verdict, keeping the votes', () => {
    const g = accuse();
    expect(g.phase).toBe('DEFENSE');
    expect(g.accusedId).toBe('p3');
    expect(g.votes.p0).toBe('p3');
    expect(g.players.find((p) => p.id === 'p3')!.alive).toBe(true);
    expect(viewFor(g, 'p5', 0).accusedId).toBe('p3');
    expect(viewFor(g, 'p5', 0).votes.p0).toBe('p3'); // votes stay public during the trial
    expect(g.chat.at(-1)?.text).toMatch(/on trial/);
  });

  it('votes can still change, and the final tally decides', () => {
    let g = accuse();
    g = act(g, 'p1', { type: 'VOTE', targetId: 'p0' });
    g = act(g, 'p2', { type: 'VOTE', targetId: 'p0' }); // now p0 has 3, p3 has 1
    g = advance(g, ctxAt(0));
    expect(g.phase).toBe('VOTE_RESULTS');
    expect(g.voteResult?.eliminatedId).toBe('p0');
    expect(g.accusedId).toBe('p3'); // kept for the verdict screen
  });

  it('a defense that splits the vote saves the accused', () => {
    let g = accuse();
    g = act(g, 'p1', { type: 'VOTE', targetId: SKIP });
    g = act(g, 'p2', { type: 'VOTE', targetId: SKIP }); // p3: 1, skip: 2, p0: 1
    g = advance(g, ctxAt(0));
    expect(g.voteResult?.eliminatedId).toBeNull();
  });

  it('only the accused speaks to the living; ghosts can still whisper', () => {
    let g = accuse();
    expect(applyIntent(g, 'p4', { type: 'CHAT', text: 'guilty!' }, ctxAt(0)).ok).toBe(false);
    g = act(g, 'p3', { type: 'CHAT', text: 'I am innocent!' });
    expect(g.chat.at(-1)).toMatchObject({ channel: 'DAY', fromId: 'p3' });
    g.players[5].alive = false;
    g = act(g, 'p5', { type: 'CHAT', text: 'boo' });
    expect(g.chat.at(-1)?.channel).toBe('DEAD');
  });

  it('the accused can rest their case to end it early; nobody else can', () => {
    let g = accuse();
    expect(applyIntent(g, 'p4', { type: 'DAY_READY' }, ctxAt(1000)).ok).toBe(false);
    expect(viewFor(g, 'p3', 0).actionKind).toBe('READY');
    expect(viewFor(g, 'p4', 0).actionKind).toBe('VOTE');
    g = act(g, 'p3', { type: 'DAY_READY' }, 1000);
    expect(g.phaseEndsAt).toBe(1000 + EARLY_END_GRACE_MS);
  });

  it('is skipped on a tie, and when the host turns it off', () => {
    let g = advance(advance(advance(nightWith(STD), ctxAt(0)), ctxAt(0)), ctxAt(0));
    g = act(g, 'p0', { type: 'VOTE', targetId: 'p3' });
    g = act(g, 'p1', { type: 'VOTE', targetId: 'p4' });
    expect(advance(g, ctxAt(0)).phase).toBe('VOTE_RESULTS');

    let off = act(lobby(6), 'p0', { type: 'UPDATE_SETTINGS', settings: { enableLastWords: false } });
    expect(off.settings.enableLastWords).toBe(false);
    off = act(off, 'p0', { type: 'START' });
    off = structuredClone(off);
    off.players.forEach((p, i) => (p.role = STD[i]));
    off = advance(advance(advance(advance(off, ctxAt(0)), ctxAt(0)), ctxAt(0)), ctxAt(0)); // → VOTING
    for (const id of ['p0', 'p1', 'p2']) off = act(off, id, { type: 'VOTE', targetId: 'p3' });
    off = advance(off, ctxAt(0));
    expect(off.phase).toBe('VOTE_RESULTS');
    expect(off.voteResult?.eliminatedId).toBe('p3');
  });
});

describe('viewFor (anti-cheat filtering)', () => {
  const roles: Role[] = ['MAFIA', 'MAFIA', 'DOCTOR', 'DETECTIVE', 'VILLAGER', 'VILLAGER', 'VILLAGER'];
  const visible = (g: Game, viewer: string) =>
    Object.fromEntries(viewFor(g, viewer).players.map((p) => [p.id, p.role]));

  it('a villager sees only their own role', () => {
    const v = visible(nightWith(roles), 'p4');
    expect(v.p4).toBe('VILLAGER');
    expect(Object.values(v).filter((r) => r !== 'HIDDEN')).toHaveLength(1);
  });

  it('mafia see fellow mafia but nobody else', () => {
    const v = visible(nightWith(roles), 'p0');
    expect(v).toMatchObject({ p0: 'MAFIA', p1: 'MAFIA', p2: 'HIDDEN', p3: 'HIDDEN' });
  });

  it('the dead see everyone', () => {
    const g = nightWith(roles);
    g.players[4].alive = false;
    g.players[4].revealed = true;
    const v = viewFor(g, 'p4');
    expect(v.me.isSpectator).toBe(true);
    expect(v.players.every((p) => p.role !== 'HIDDEN')).toBe(true);
  });

  it('revealed (eliminated) roles are public', () => {
    const g = nightWith(roles);
    g.players[0].alive = false;
    g.players[0].revealed = true;
    expect(visible(g, 'p5').p0).toBe('MAFIA');
  });

  it('everything is revealed at game over', () => {
    const g = removePlayer(removePlayer(nightWith(roles), 'p0', ctxAt(0)), 'p1', ctxAt(0));
    expect(g.phase).toBe('GAME_OVER');
    const v = viewFor(g, 'p5');
    expect(v.players.every((p) => p.role !== 'HIDDEN')).toBe(true);
    expect(v.history).not.toBeNull();
  });

  it('detective results go only to the detective', () => {
    const g = act(nightWith(roles), 'p3', { type: 'NIGHT_TARGET', targetId: 'p0' });
    expect(viewFor(g, 'p3').investigations).toEqual([{ round: 1, targetId: 'p0', isMafia: true }]);
    for (const id of ['p0', 'p1', 'p2', 'p4']) expect(viewFor(g, id).investigations).toEqual([]);
  });

  it('mafia picks are visible to the mafia only', () => {
    const g = act(nightWith(roles), 'p0', { type: 'NIGHT_TARGET', targetId: 'p4' });
    expect(viewFor(g, 'p1').night?.mafiaPicks).toEqual({ p0: 'p4' });
    expect(viewFor(g, 'p2').night?.mafiaPicks).toBeNull();
    expect(viewFor(g, 'p4').night?.mafiaPicks).toBeNull();
  });

  it('mafia chat and ghost chat are filtered', () => {
    let g = nightWith(roles);
    g = act(g, 'p0', { type: 'CHAT', text: 'get p4' });
    expect(applyIntent(g, 'p4', { type: 'CHAT', text: 'hi' }, ctxAt(0)).ok).toBe(false);
    expect(viewFor(g, 'p1').chat.some((m) => m.text === 'get p4')).toBe(true);
    expect(viewFor(g, 'p4').chat.some((m) => m.text === 'get p4')).toBe(false);
    g.players[6].alive = false;
    g = act(g, 'p6', { type: 'CHAT', text: 'boo' });
    expect(viewFor(g, 'p6').chat.some((m) => m.text === 'boo')).toBe(true);
    expect(viewFor(g, 'p5').chat.some((m) => m.text === 'boo')).toBe(false);
  });

  it('never leaks tokens or the doctor’s save', () => {
    let g = nightWith(roles);
    g = act(g, 'p2', { type: 'NIGHT_TARGET', targetId: 'p5' });
    for (const p of g.players) {
      const json = JSON.stringify(viewFor(g, p.id));
      for (const q of g.players) expect(json).not.toContain(`"${q.token}"`);
      if (p.id !== 'p2') expect(viewFor(g, p.id).night?.myTargetId ?? null).toBeNull();
    }
  });
});
