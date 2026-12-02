import type { Phase, Role, RoomSettings } from './types';

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 12;
export const MAX_NAME_LENGTH = 16;
export const MAX_CHAT_LENGTH = 200;

/** Room-code alphabet: no ambiguous characters (O/0, I/1/L). */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const ROOM_CODE_LENGTH = 4;

/** Fixed phase lengths in seconds (others come from RoomSettings). */
export const PHASE_SECONDS = {
  ROLE_REVEAL: 25,
  NIGHT_RESULTS: 9,
  VOTE_RESULTS: 10,
  DEFENSE: 20,
} as const;

export const DEFAULT_SETTINGS: RoomSettings = {
  discussionSeconds: 90,
  votingSeconds: 45,
  nightSeconds: 40,
  enableDoctor: true,
  enableDetective: true,
  enableJester: true,
  enableLastWords: true,
};

export const SETTINGS_LIMITS = {
  discussionSeconds: [20, 300],
  votingSeconds: [15, 120],
  nightSeconds: [15, 120],
} as const;

export const ROLE_INFO: Record<Role, { name: string; team: 'Mafia' | 'Village' | 'Neutral'; color: string; goal: string; power: string }> = {
  MAFIA: {
    name: 'Mafia',
    team: 'Mafia',
    color: '#D62839',
    goal: 'Outnumber the village.',
    power: 'Each night, agree with your partners on one villager to eliminate.',
  },
  DOCTOR: {
    name: 'Doctor',
    team: 'Village',
    color: '#2EC4B6',
    goal: 'Find and eliminate the Mafia.',
    power: 'Each night, protect one player. Not the same person two nights in a row.',
  },
  DETECTIVE: {
    name: 'Detective',
    team: 'Village',
    color: '#4CC9F0',
    goal: 'Find and eliminate the Mafia.',
    power: 'Each night, investigate one player to learn if they are Mafia.',
  },
  VILLAGER: {
    name: 'Villager',
    team: 'Village',
    color: '#E9D8A6',
    goal: 'Find and eliminate the Mafia.',
    power: 'No night power. Your voice and your vote are your weapons.',
  },
  JESTER: {
    name: 'Jester',
    team: 'Neutral',
    color: '#9D4EDD',
    goal: 'Trick the village into voting you out.',
    power: 'You are not Mafia, but act like it. Get voted out by day and you win alone.',
  },
};

export const PHASE_LABEL: Record<Phase, string> = {
  LOBBY: 'Lobby',
  ROLE_REVEAL: 'Role Reveal',
  NIGHT: 'Night',
  NIGHT_RESULTS: 'Dawn',
  DISCUSSION: 'Discussion',
  VOTING: 'Voting',
  DEFENSE: 'Last Words',
  VOTE_RESULTS: 'Verdict',
  GAME_OVER: 'Game Over',
};
