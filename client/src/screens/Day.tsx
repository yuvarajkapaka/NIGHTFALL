import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ROLE_INFO, SKIP, type PlayerView, type PublicPlayer, type VoteTarget } from '@nightfall/shared';
import { Button } from '../components/Button';
import { CountdownRing, phaseTotalSeconds } from '../components/CountdownRing';
import { GameShell } from '../components/GameShell';
import { RoleIcon } from '../components/Icons';
import { PlayerCircle } from '../components/PlayerCircle';
import { play } from '../fx/sound';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { haptic } from '../lib/haptics';
import { api, attempt } from '../net/api';
import { DetectiveNotes } from './Night';

const nameOf = (v: PlayerView, id: string | null | undefined) => v.players.find((p) => p.id === id)?.name ?? '—';

function countVotes(votes: Record<string, VoteTarget>) {
  const counts: Record<string, number> = {};
  for (const t of Object.values(votes)) counts[t] = (counts[t] ?? 0) + 1;
  return counts;
}

/** Unique leader (ties → null). */
function leader(counts: Record<string, number>): string | null {
  let best: string | null = null;
  let max = 0;
  let tie = false;
  for (const [id, n] of Object.entries(counts)) {
    if (n > max) {
      max = n;
      best = id;
      tie = false;
    } else if (n === max) tie = true;
  }
  return tie || best === SKIP ? null : best;
}

function Discussion({ view }: { view: PlayerView }) {
  const me = view.players.find((p) => p.id === view.me.id)!;
  const alive = view.players.filter((p) => p.alive);
  const ready = alive.filter((p) => p.ready).length;
  return (
    <GameShell
      view={view}
      footer={
        view.me.alive ? (
          <Button variant={me.ready ? 'ghost' : 'primary'} disabled={me.ready} onClick={() => void attempt(api.dayReady())}>
            {me.ready ? `Waiting for others (${ready}/${alive.length})` : `Ready to vote (${ready}/${alive.length})`}
          </Button>
        ) : undefined
      }
    >
      <PlayerCircle
        players={view.players}
        meId={view.me.id}
        label="Discussion"
        showReady
        center={<CountdownRing endsAt={view.phaseEndsAt} total={phaseTotalSeconds(view)} size={128} heartbeat label="discuss" />}
      />
      <DetectiveNotes view={view} />
    </GameShell>
  );
}

/** Open the chat panel from anywhere (the Chat component listens). */
export const openChat = () => window.dispatchEvent(new Event('nf:open-chat'));

/** The accused's words during their defense, shown big so nobody needs the chat open. */
function Plea({ view }: { view: PlayerView }) {
  const accused = view.players.find((p) => p.id === view.accusedId);
  // Everything after the narrator's "… is on trial" line.
  const start = [...view.chat].reverse().find((m) => m.channel === 'SYSTEM' && /on trial/.test(m.text))?.seq ?? Infinity;
  const plea = [...view.chat].reverse().find((m) => m.seq > start && m.fromId === view.accusedId && m.channel === 'DAY');
  if (!accused) return null;
  const mine = accused.id === view.me.id;
  return (
    <div className="mx-auto mb-1 min-h-14 w-full max-w-sm px-2 text-center" aria-live="polite">
      <AnimatePresence mode="wait">
        <motion.p
          key={plea?.id ?? 'silent'}
          initial={{ opacity: 0, y: 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6 }}
          className={plea ? 'font-display text-lg font-bold leading-snug text-fg' : 'text-sm italic text-fg-muted'}
        >
          {plea ? `“${plea.text}”` : mine ? 'Everyone is listening…' : `${accused.name} hasn’t said a word yet…`}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

function Voting({ view }: { view: PlayerView }) {
  const defense = view.phase === 'DEFENSE';
  const accused = defense && view.accusedId === view.me.id;
  const me = view.players.find((p) => p.id === view.me.id);
  const [optimistic, setOptimistic] = useState<VoteTarget | null | undefined>(undefined);
  const serverVote = view.votes[view.me.id] ?? null;
  useEffect(() => setOptimistic(undefined), [serverVote]);
  const myVote = optimistic !== undefined ? optimistic : serverVote;

  // Merge my optimistic vote into the public tally so the UI reacts instantly.
  const votes = useMemo(() => {
    const v = { ...view.votes };
    if (optimistic !== undefined) {
      if (optimistic === null) delete v[view.me.id];
      else v[view.me.id] = optimistic;
    }
    return v;
  }, [view.votes, optimistic, view.me.id]);
  const counts = useMemo(() => countVotes(votes), [votes]);
  const lead = leader(counts);
  const alive = view.players.filter((p) => p.alive);
  const voted = Object.keys(votes).length;

  // A soft tick whenever someone else's vote lands.
  const serverVotes = Object.keys(view.votes).length;
  const prevVotes = useRef(serverVotes);
  useEffect(() => {
    if (serverVotes > prevVotes.current) play('tick');
    prevVotes.current = serverVotes;
  }, [serverVotes]);

  const cast = async (target: VoteTarget) => {
    const next = myVote === target ? null : target;
    haptic(18);
    play('select');
    setOptimistic(next);
    if (!(await attempt(api.vote(next)))) setOptimistic(undefined);
  };

  return (
    <GameShell
      view={view}
      footer={
        accused ? (
          <div className="grid gap-2">
            <Button variant="primary" onClick={openChat}>
              Plead in chat
            </Button>
            <Button variant="ghost" size="md" disabled={me?.ready} onClick={() => void attempt(api.dayReady())}>
              {me?.ready ? 'Case rested…' : 'I rest my case'}
            </Button>
          </div>
        ) : view.me.alive ? (
          <div className="grid gap-2">
            <div className="glass flex min-h-12 items-center justify-center rounded-2xl px-4 text-sm" role="status">
              {myVote === null ? (
                <span className="text-fg-muted">Tap a player to vote · {voted}/{alive.length} voted</span>
              ) : myVote === SKIP ? (
                <span>You chose to skip · {voted}/{alive.length} voted</span>
              ) : (
                <span>
                  You voted for <b className="text-mafia">{nameOf(view, myVote)}</b> · {voted}/{alive.length}
                </span>
              )}
            </div>
            <Button variant="ghost" size="md" onClick={() => void cast(SKIP)} aria-pressed={myVote === SKIP}>
              {myVote === SKIP ? 'Undo skip' : `Skip vote${counts[SKIP] ? ` (${counts[SKIP]})` : ''}`}
            </Button>
          </div>
        ) : undefined
      }
    >
      {defense && <Plea view={view} />}
      <PlayerCircle
        players={view.players}
        meId={view.me.id}
        label={defense ? 'On trial' : 'Vote to eliminate'}
        canSelect={view.me.alive ? (p: PublicPlayer) => p.alive && p.id !== view.me.id : undefined}
        onSelect={view.me.alive ? (p) => void cast(p.id) : undefined}
        selectedId={myVote && myVote !== SKIP ? myVote : null}
        reticle="VOTE"
        accent="#D62839"
        votes={votes}
        voteCounts={counts}
        spotlightId={defense ? view.accusedId : lead}
        center={<CountdownRing endsAt={view.phaseEndsAt} total={phaseTotalSeconds(view)} size={defense ? 104 : 120} heartbeat label={defense ? 'trial' : 'vote'} />}
      />
    </GameShell>
  );
}

/** Suspense: drumroll while a spotlight sweeps the circle, then the verdict. */
function Verdict({ view }: { view: PlayerView }) {
  const reduced = useReducedMotion();
  const res = view.voteResult;
  const eliminated = view.players.find((p) => p.id === res?.eliminatedId);
  const candidates = useMemo(() => view.players.filter((p) => p.alive || p.id === res?.eliminatedId), [view.players, res?.eliminatedId]);
  const [sweep, setSweep] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(reduced);

  useEffect(() => {
    if (reduced) return;
    play('drumroll');
    let i = 0;
    let delay = 90;
    let timer: ReturnType<typeof setTimeout>;
    const step = () => {
      setSweep(candidates[i % candidates.length]?.id ?? null);
      i++;
      delay *= 1.13;
      if (delay < 420) timer = setTimeout(step, delay);
      else
        timer = setTimeout(() => {
          setSweep(eliminated?.id ?? null);
          setRevealed(true);
          play(eliminated ? 'gong' : 'shimmer');
          haptic(eliminated ? [60, 40, 120] : 20);
        }, 350);
    };
    timer = setTimeout(step, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const role = eliminated && eliminated.role !== 'HIDDEN' ? eliminated.role : null;
  const tally = res?.tally ?? {};

  return (
    <GameShell view={view} banner={!revealed}>
      <PlayerCircle
        players={view.players}
        meId={view.me.id}
        label="The verdict"
        spotlightId={revealed ? (eliminated?.id ?? null) : sweep}
        voteCounts={revealed ? Object.fromEntries(Object.entries(tally).filter(([k]) => k !== SKIP)) : undefined}
        center={null}
      />
      <div className="mt-2 min-h-32 text-center" role="status" aria-live="assertive">
        <AnimatePresence>
          {revealed && (
            <motion.div initial={{ opacity: 0, y: 20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 200, damping: 18 }}>
              {eliminated ? (
                <>
                  <p className="font-display text-2xl font-extrabold text-fg sm:text-3xl">{eliminated.id === view.me.id ? 'You were eliminated' : `${eliminated.name} was eliminated`}</p>
                  {role && (
                    <p className="mt-2 inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-display text-lg font-bold tracking-widest" style={{ color: ROLE_INFO[role].color, background: 'rgb(5 5 12 / 0.6)', boxShadow: `0 0 24px ${ROLE_INFO[role].color}66` }}>
                      <RoleIcon role={role} size={18} /> {ROLE_INFO[role].name.toUpperCase()}
                    </p>
                  )}
                </>
              ) : (
                <p className="font-display text-2xl font-extrabold text-fg">{res?.tie ? 'A tie! No one is eliminated.' : 'The village spared everyone.'}</p>
              )}
              {!!tally[SKIP] && <p className="mt-2 text-sm text-fg-muted">{tally[SKIP]} chose to skip</p>}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </GameShell>
  );
}

export function Day({ view }: { view: PlayerView }) {
  if (view.phase === 'DISCUSSION') return <Discussion view={view} />;
  if (view.phase === 'VOTING' || view.phase === 'DEFENSE') return <Voting view={view} />;
  return <Verdict view={view} />;
}
