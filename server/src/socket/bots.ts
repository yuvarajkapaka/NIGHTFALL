// Dev-mode bots: pure decision logic. The RoomManager schedules them.
import { SKIP } from '@nightfall/shared';
import { livingPlayers, pick, type Game, type Intent, type Player, type Rng } from '../engine';

const BOT_NAMES = [
  'Ada', 'Bram', 'Cleo', 'Dorian', 'Esme', 'Felix', 'Greta', 'Hugo', 'Iris', 'Jasper',
  'Kira', 'Leon', 'Mira', 'Nico', 'Opal', 'Pavel', 'Quinn', 'Rosa', 'Silas', 'Thea',
];

export function botName(taken: string[], rng: Rng): string {
  const free = BOT_NAMES.filter((n) => !taken.some((t) => t.toLowerCase() === `${n} 🤖`.toLowerCase()));
  return `${pick(free.length ? free : BOT_NAMES, rng)} 🤖`;
}

/** What a bot wants to do right now, or null if it has nothing to do. */
export function botIntent(g: Game, bot: Player, rng: Rng): Intent | null {
  const others = livingPlayers(g).filter((p) => p.id !== bot.id);
  switch (g.phase) {
    case 'ROLE_REVEAL':
      return bot.ready ? null : { type: 'ROLE_READY' };

    case 'NIGHT': {
      if (!bot.alive) return null;
      if (bot.role === 'MAFIA' && !(bot.id in g.night.mafiaPicks)) {
        // Follow a teammate's pick half the time, so bots tend to agree.
        const teamPick = Object.values(g.night.mafiaPicks)[0];
        if (teamPick && rng() < 0.5) return { type: 'NIGHT_TARGET', targetId: teamPick };
        const targets = others.filter((p) => p.role !== 'MAFIA');
        return targets.length ? { type: 'NIGHT_TARGET', targetId: pick(targets, rng).id } : null;
      }
      if (bot.role === 'DOCTOR' && g.night.doctorSaveId === null) {
        const targets = livingPlayers(g).filter((p) => p.id !== g.lastDoctorSaveId);
        return targets.length ? { type: 'NIGHT_TARGET', targetId: pick(targets, rng).id } : null;
      }
      if (bot.role === 'DETECTIVE' && g.night.detectiveTargetId === null && others.length) {
        return { type: 'NIGHT_TARGET', targetId: pick(others, rng).id };
      }
      return null;
    }

    case 'DISCUSSION':
      return bot.alive && !bot.ready ? { type: 'DAY_READY' } : null;

    case 'VOTING':
      if (!bot.alive || bot.id in g.votes) return null;
      if (rng() < 0.15 || others.length === 0) return { type: 'VOTE', targetId: SKIP };
      return { type: 'VOTE', targetId: pick(others, rng).id };

    case 'DEFENSE':
      if (!bot.alive) return null;
      if (bot.id === g.accusedId) return bot.ready ? null : { type: 'DAY_READY' };
      if (bot.id in g.votes) return null;
      return others.length ? { type: 'VOTE', targetId: rng() < 0.2 ? SKIP : pick(others, rng).id } : null;

    default:
      return null;
  }
}

/** Bots wait a bit so humans can see things happen. Discussion waits longer. */
export function botDelayMs(g: Game, rng: Rng): number {
  const base = g.phase === 'DISCUSSION' || g.phase === 'DEFENSE' ? 6000 : g.phase === 'ROLE_REVEAL' ? 2500 : 1500;
  return base + Math.floor(rng() * 3500);
}
