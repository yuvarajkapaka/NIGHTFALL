import { motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import { PHASE_SECONDS, type PlayerView } from '@nightfall/shared';
import { play } from '../fx/sound';
import { useCountdown } from '../hooks/useCountdown';
import { haptic } from '../lib/haptics';

export function phaseTotalSeconds(v: PlayerView): number {
  switch (v.phase) {
    case 'ROLE_REVEAL':
      return PHASE_SECONDS.ROLE_REVEAL;
    case 'NIGHT':
      return v.settings.nightSeconds;
    case 'NIGHT_RESULTS':
      return PHASE_SECONDS.NIGHT_RESULTS;
    case 'DISCUSSION':
      return v.settings.discussionSeconds;
    case 'VOTING':
      return v.settings.votingSeconds;
    case 'DEFENSE':
      return PHASE_SECONDS.DEFENSE;
    case 'VOTE_RESULTS':
      return PHASE_SECONDS.VOTE_RESULTS;
    default:
      return 1;
  }
}

/** green → amber → red as time runs out. */
function ringColor(frac: number): string {
  if (frac > 0.5) return '#2EC4B6';
  if (frac > 0.2) return '#F4A261';
  return '#D62839';
}

interface Props {
  endsAt: number | null;
  total: number;
  size?: number;
  /** Heartbeat sound + haptic in the last 10s. */
  heartbeat?: boolean;
  label?: string;
}

export function CountdownRing({ endsAt, total, size = 132, heartbeat = false, label }: Props) {
  const left = useCountdown(endsAt);
  const secs = Math.ceil(left);
  const frac = total > 0 ? Math.min(1, left / total) : 0;
  const urgent = secs <= 10 && secs > 0;
  const stroke = Math.max(6, size * 0.06);
  const r = (size - stroke) / 2 - 2;
  const c = 2 * Math.PI * r;
  const color = ringColor(frac);

  const lastBeat = useRef<number | null>(null);
  useEffect(() => {
    if (!heartbeat || !urgent || lastBeat.current === secs) return;
    lastBeat.current = secs;
    play('heartbeat', secs <= 3 ? 1.25 : 1);
    haptic([18, 90, 12]);
  }, [secs, urgent, heartbeat]);

  return (
    <motion.div
      className="relative grid place-items-center"
      style={{ width: size, height: size }}
      animate={urgent ? { scale: [1, 1.07, 1, 1.04, 1] } : { scale: 1 }}
      transition={urgent ? { repeat: Infinity, duration: 1, times: [0, 0.12, 0.3, 0.42, 1] } : undefined}
      role="timer"
      aria-label={`${secs} seconds left${label ? ` — ${label}` : ''}`}
    >
      <svg width={size} height={size} className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} stroke="rgb(255 255 255 / 0.1)" strokeWidth={stroke} fill="rgb(5 5 12 / 0.35)" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: 'stroke-dashoffset 0.1s linear, stroke 0.8s ease', filter: `drop-shadow(0 0 ${urgent ? 10 : 5}px ${color})` }}
        />
      </svg>
      <div className="relative flex flex-col items-center leading-none">
        <span className="font-display font-extrabold tabular text-ink" style={{ fontSize: size * (secs >= 60 ? 0.28 : 0.34), textShadow: `0 0 18px ${color}` }}>
          {secs >= 60 ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : secs}
        </span>
        {label && <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink/70">{label}</span>}
      </div>
    </motion.div>
  );
}
