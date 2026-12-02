import { MIN_PLAYERS, type PlayerView } from '@nightfall/shared';

export interface Instruction {
  title: string;
  text: string;
}

/** The "what do I do now?" banner for every phase and role. */
export function instructionFor(v: PlayerView): Instruction {
  const me = v.me;
  const ghost = me.isSpectator;
  switch (v.phase) {
    case 'LOBBY': {
      const n = v.players.length;
      if (me.isHost)
        return n < MIN_PLAYERS
          ? { title: 'Gather the village', text: `Share the code. ${MIN_PLAYERS - n} more player${MIN_PLAYERS - n === 1 ? '' : 's'} needed.` }
          : { title: 'Ready when you are', text: 'Everyone in? Start the game.' };
      return { title: 'Waiting for the host', text: 'The host will start the game soon.' };
    }
    case 'ROLE_REVEAL':
      return { title: 'Your secret role', text: 'Tap the card to reveal your role. Shield your screen!' };
    case 'NIGHT':
      if (ghost) return { title: 'You are a ghost', text: 'Watch the night unfold. You see everything.' };
      switch (me.role) {
        case 'MAFIA':
          return { title: 'Choose a victim', text: 'Tap a player. Your partners see your pick live.' };
        case 'DOCTOR':
          return { title: 'Protect someone', text: 'Tap a player to shield them tonight. You may pick yourself.' };
        case 'DETECTIVE':
          return v.night?.myTargetId
            ? { title: 'Investigation complete', text: 'Remember what you learned. Keep it subtle tomorrow.' }
            : { title: 'Investigate', text: 'Pick a player, then confirm to learn if they are Mafia.' };
        case 'JESTER':
          return { title: 'Sleep, fool', text: 'Rest up. Tomorrow you play the villain.' };
        default:
          return { title: 'The village sleeps', text: 'Put your phone down and close your eyes…' };
      }
    case 'NIGHT_RESULTS':
      return { title: 'Dawn breaks', text: 'The village wakes to news…' };
    case 'DISCUSSION':
      return ghost
        ? { title: 'Ghosts can’t speak to the living', text: 'Watch, and whisper with the other ghosts.' }
        : me.role === 'JESTER'
          ? { title: 'Act like the Mafia', text: 'Look guilty, but not too obvious. Get them to vote you out and you win.' }
          : { title: 'Discuss', text: 'Who is lying? Tap “Ready to vote” when you’ve heard enough.' };
    case 'VOTING':
      return ghost
        ? { title: 'The living vote', text: 'Watch the accusations fly.' }
        : me.role === 'JESTER'
          ? { title: 'Vote', text: 'You want the votes on you. Steer them your way, but don’t give it away.' }
          : { title: 'Vote', text: 'Tap a player to vote them out, or skip. You can change your vote.' };
    case 'DEFENSE': {
      const name = v.players.find((p) => p.id === v.accusedId)?.name ?? 'The accused';
      if (v.accusedId === me.id)
        return me.role === 'JESTER'
          ? { title: 'You’re on trial!', text: 'Perfect. Sound guilty, but not too guilty, and seal the vote.' }
          : { title: 'You’re on trial!', text: 'Plead your case in the chat. Votes can still change.' };
      return ghost
        ? { title: `${name} is on trial`, text: 'Watch the last words.' }
        : { title: `${name} is on trial`, text: 'Hear their last words. You can still change your vote.' };
    }
    case 'VOTE_RESULTS':
      return { title: 'The verdict', text: 'The village has decided…' };
    case 'GAME_OVER':
      return { title: 'Game over', text: v.me.isHost ? 'Play again with the same village?' : 'Waiting for the host…' };
  }
}

export const winnerTitle = (w: PlayerView['winner']) =>
  w === 'MAFIA' ? 'The Mafia rule the night' : w === 'JESTER' ? 'The Jester fooled you all' : 'The village prevails';
