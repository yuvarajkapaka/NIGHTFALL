// The main game board: players seated around the village fire.
// The local player always sits at the bottom of the circle.
import { AnimatePresence, motion } from 'framer-motion';
import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SKIP, type ActionKind, type PublicPlayer, type VoteTarget } from '@nightfall/shared';
import { Avatar, type Marker } from './Avatar';

export interface PlayerCircleProps {
  players: PublicPlayer[];
  meId: string;
  canSelect?: (p: PublicPlayer) => boolean;
  selectedId?: string | null;
  onSelect?: (p: PublicPlayer) => void;
  reticle?: ActionKind;
  accent?: string;
  markers?: Record<string, Marker[]>;
  votes?: Record<string, VoteTarget>;
  voteCounts?: Record<string, number>;
  spotlightId?: string | null;
  stamps?: Record<string, 'MAFIA' | 'INNOCENT'>;
  showReady?: boolean;
  center?: ReactNode;
  label: string;
  /** Players fly in from the fire (lobby). Elsewhere seats simply fade in. */
  flyIn?: boolean;
}

interface Seat {
  player: PublicPlayer;
  x: number;
  y: number;
}

export function useSeats(players: PublicPlayer[], meId: string, width: number) {
  return useMemo(() => {
    const n = Math.max(players.length, 1);
    const size = Math.round(Math.min(96, Math.max(44, width * (n <= 6 ? 0.19 : n <= 9 ? 0.16 : 0.135))));
    const radius = width / 2 - size / 2 - 16;
    const meIndex = Math.max(0, players.findIndex((p) => p.id === meId));
    const seats: Seat[] = players.map((player, i) => {
      // Rotate so "me" is at the bottom (90°), others go clockwise.
      const angle = Math.PI / 2 + ((i - meIndex) * 2 * Math.PI) / n;
      return { player, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
    });
    return { seats, size, radius };
  }, [players, meId, width]);
}

export function PlayerCircle({
  players,
  meId,
  canSelect,
  selectedId,
  onSelect,
  reticle,
  accent,
  markers,
  votes,
  voteCounts,
  spotlightId,
  stamps,
  showReady,
  center,
  label,
  flyIn = false,
}: PlayerCircleProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { seats, size } = useSeats(players, meId, width);
  const pos = useMemo(() => Object.fromEntries(seats.map((s) => [s.player.id, s])), [seats]);
  const half = width / 2;

  // Vote lines: from voter to target, trimmed so they start/end at avatar edges.
  const lines = useMemo(() => {
    if (!votes) return [];
    return Object.entries(votes)
      .filter(([, t]) => t !== SKIP && pos[t])
      .map(([voter, target]) => {
        const a = pos[voter];
        const b = pos[target];
        if (!a || !b) return null;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const len = Math.hypot(dx, dy) || 1;
        const trim = size / 2 + 4;
        return {
          id: `${voter}->${target}`,
          mine: voter === meId,
          x1: half + a.x + (dx / len) * trim,
          y1: half + a.y + (dy / len) * trim,
          x2: half + b.x - (dx / len) * trim,
          y2: half + b.y - (dy / len) * trim,
        };
      })
      .filter(Boolean) as { id: string; mine: boolean; x1: number; y1: number; x2: number; y2: number }[];
  }, [votes, pos, size, half, meId]);

  const spot = spotlightId ? pos[spotlightId] : null;

  return (
    <div ref={ref} role="group" aria-label={label} className="ghostable relative mx-auto aspect-square w-full max-w-[min(100%,58vh,520px)]">
      {/* Spotlight cone */}
      <AnimatePresence>
        {spot && (
          <motion.div
            key="spot"
            className="pointer-events-none absolute inset-0 rounded-full"
            initial={{ opacity: 0 }}
            animate={{
              opacity: 1,
              background: `radial-gradient(circle at ${50 + (spot.x / width) * 100}% ${50 + (spot.y / width) * 100}%, rgb(214 40 57 / 0.45), transparent ${size * 0.12 + 14}%)`,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6 }}
          />
        )}
      </AnimatePresence>

      {/* Center slot (fire / countdown / status) */}
      <div className="absolute inset-[24%] grid place-items-center">{center}</div>

      {/* Vote lines */}
      <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" viewBox={`0 0 ${width} ${width}`} aria-hidden>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" fill="#D62839" />
          </marker>
        </defs>
        <AnimatePresence>
          {lines.map((l) => (
            <motion.line
              key={l.id}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke="#D62839"
              strokeWidth={l.mine ? 3 : 2}
              strokeLinecap="round"
              strokeOpacity={l.mine ? 0.95 : 0.6}
              markerEnd="url(#arrow)"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              style={{ filter: 'drop-shadow(0 0 4px rgb(214 40 57 / 0.8))' }}
            />
          ))}
        </AnimatePresence>
      </svg>

      {/* Seats */}
      <AnimatePresence>
        {seats.map(({ player, x, y }) => {
          const selectable = !!onSelect && !!canSelect?.(player);
          return (
            <motion.div
              key={player.id}
              className="absolute left-1/2 top-1/2"
              style={{ marginLeft: -size / 2, marginTop: -size / 2 }}
              initial={flyIn ? { x: 0, y: 0, scale: 0, opacity: 0 } : { x, y, scale: 0.9, opacity: 0 }}
              animate={{ x, y, scale: 1, opacity: canSelect && !selectable && player.alive ? 0.55 : 1 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 180, damping: 17 }}
            >
              <Avatar
                player={player}
                isMe={player.id === meId}
                size={size}
                selected={selectedId === player.id}
                selectable={selectable}
                reticle={reticle}
                accent={accent}
                markers={markers?.[player.id]}
                voteCount={voteCounts?.[player.id]}
                spotlight={spotlightId === player.id}
                stamp={stamps?.[player.id] ?? null}
                showReady={showReady}
                onSelect={() => onSelect?.(player)}
              />
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
