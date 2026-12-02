import { MAX_PLAYERS, MIN_PLAYERS, type Role, type RoomSettings } from '@nightfall/shared';
import { shuffle } from './rng';
import type { Rng } from './types';

/**
 * Role list for a given table size.
 *   5–6:   1 Mafia, Doctor, Detective, rest Villagers
 *   7–9:   2 Mafia, Doctor, Detective, rest Villagers
 *   10–12: 3 Mafia, Doctor, Detective, Jester, rest Villagers
 * Disabled special roles become Villagers.
 */
export function rolesFor(count: number, settings: Pick<RoomSettings, 'enableDoctor' | 'enableDetective' | 'enableJester'>): Role[] {
  if (count < MIN_PLAYERS || count > MAX_PLAYERS) {
    throw new Error(`Player count must be ${MIN_PLAYERS}–${MAX_PLAYERS}, got ${count}`);
  }
  const mafia = count >= 10 ? 3 : count >= 7 ? 2 : 1;
  const roles: Role[] = Array.from({ length: mafia }, () => 'MAFIA' as const);
  if (settings.enableDoctor) roles.push('DOCTOR');
  if (settings.enableDetective) roles.push('DETECTIVE');
  if (settings.enableJester && count >= 10) roles.push('JESTER');
  while (roles.length < count) roles.push('VILLAGER');
  return roles;
}

/** Returns playerId → role, randomly dealt. */
export function dealRoles(playerIds: readonly string[], settings: RoomSettings, rng: Rng): Record<string, Role> {
  const roles = shuffle(rolesFor(playerIds.length, settings), rng);
  return Object.fromEntries(playerIds.map((id, i) => [id, roles[i]]));
}
