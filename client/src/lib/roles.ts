import { ROLE_INFO, type ActionKind, type Role, type VisibleRole } from '@nightfall/shared';

export const roleColor = (r: VisibleRole | null | undefined): string =>
  r && r !== 'HIDDEN' ? ROLE_INFO[r].color : '#8a8aa3';

export const roleName = (r: Role) => ROLE_INFO[r].name;

/** Color used for night targeting (reticle, glow) by action kind. */
export const actionColor = (a: ActionKind): string =>
  a === 'KILL' ? ROLE_INFO.MAFIA.color : a === 'SAVE' ? ROLE_INFO.DOCTOR.color : a === 'INVESTIGATE' ? ROLE_INFO.DETECTIVE.color : '#D62839';

export const ROLE_ORDER: Role[] = ['MAFIA', 'DOCTOR', 'DETECTIVE', 'VILLAGER', 'JESTER'];
