import { AnimatePresence, motion } from 'framer-motion';
import type { ActionKind, PublicPlayer } from '@nightfall/shared';
import { avatarStyle } from '../lib/avatar';
import { roleColor, roleName } from '../lib/roles';
import { BotIcon, CheckIcon, CrosshairIcon, CrownIcon, MagnifierIcon, RoleIcon, ShieldIcon, WifiOffIcon } from './Icons';

export interface Marker {
  id: string;
  name: string;
  color: string;
}

export interface AvatarProps {
  player: PublicPlayer;
  isMe: boolean;
  size: number;
  selected?: boolean;
  selectable?: boolean;
  reticle?: ActionKind;
  accent?: string;
  markers?: Marker[];
  voteCount?: number;
  spotlight?: boolean;
  stamp?: 'MAFIA' | 'INNOCENT' | null;
  showReady?: boolean;
  onSelect?: () => void;
}

function Reticle({ kind, color, size }: { kind: ActionKind; color: string; size: number }) {
  const Icon = kind === 'SAVE' ? ShieldIcon : kind === 'INVESTIGATE' ? MagnifierIcon : CrosshairIcon;
  return (
    <motion.div
      className="pointer-events-none absolute inset-0 grid place-items-center"
      initial={{ scale: 1.8, opacity: 0, rotate: -45 }}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      exit={{ scale: 0.6, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 22 }}
      style={{ color }}
    >
      <motion.div
        animate={kind === 'KILL' || kind === 'VOTE' ? { rotate: 360 } : { scale: [1, 1.08, 1] }}
        transition={kind === 'KILL' || kind === 'VOTE' ? { repeat: Infinity, duration: 6, ease: 'linear' } : { repeat: Infinity, duration: 1.6 }}
        className="drop-shadow-[0_0_8px_currentColor]"
      >
        <Icon size={size * 1.25} strokeWidth={1.2} />
      </motion.div>
    </motion.div>
  );
}

export function Avatar({ player, isMe, size, selected, selectable, reticle, accent = '#E9D8A6', markers, voteCount, spotlight, stamp, showReady, onSelect }: AvatarProps) {
  const style = avatarStyle(player.id, player.name);
  const dead = !player.alive;
  const roleKnown = player.role !== 'HIDDEN';
  const glow = selected ? accent : roleKnown && !isMe ? roleColor(player.role) : null;

  const label = [
    player.name,
    isMe ? '(you)' : '',
    player.isHost ? 'host' : '',
    dead ? 'dead' : '',
    roleKnown ? roleName(player.role as never) : '',
    !player.connected ? 'reconnecting' : '',
    voteCount ? `${voteCount} votes` : '',
    selected ? 'selected' : '',
  ]
    .filter(Boolean)
    .join(', ');

  const Tag = selectable ? motion.button : motion.div;

  return (
    <div className="relative flex flex-col items-center" style={{ width: size }}>
      {/* Vote count bubble */}
      <AnimatePresence>
        {!!voteCount && (
          <motion.div
            key={voteCount}
            className="absolute -top-3 z-20 grid h-7 min-w-7 place-items-center rounded-full bg-mafia px-2 text-sm font-bold text-white tabular shadow-[0_0_16px_rgb(214_40_57/0.8)]"
            initial={{ scale: 0.2, y: 8 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 600, damping: 14 }}
            aria-hidden
          >
            {voteCount}
          </motion.div>
        )}
      </AnimatePresence>

      <Tag
        type={selectable ? 'button' : undefined}
        onClick={selectable ? onSelect : undefined}
        aria-label={label}
        role={selectable ? undefined : 'img'}
        aria-pressed={selectable ? !!selected : undefined}
        disabled={selectable ? false : undefined}
        className={`relative rounded-full ${selectable ? 'cursor-pointer' : 'cursor-default'}`}
        style={{ width: size, height: size }}
        animate={{ y: selected ? -8 : 0, scale: selected ? 1.08 : 1 }}
        whileTap={selectable ? { scale: 0.92 } : undefined}
        transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      >
        {/* Spotlight / glow */}
        {(glow || spotlight) && (
          <motion.span
            className="absolute -inset-2 rounded-full"
            style={{ boxShadow: `0 0 ${spotlight ? 36 : 22}px ${spotlight ? 10 : 4}px ${spotlight ? '#D62839' : glow}` }}
            initial={{ opacity: 0 }}
            animate={{ opacity: selected || spotlight ? [0.7, 1, 0.7] : 0.55 }}
            transition={selected || spotlight ? { repeat: Infinity, duration: 1.4 } : { duration: 0.4 }}
          />
        )}
        {/* Face */}
        <span
          className="absolute inset-0 grid place-items-center overflow-hidden rounded-full font-display font-extrabold text-white transition-[filter] duration-700"
          style={{
            background: `radial-gradient(circle at 30% 25%, rgb(255 255 255 / 0.35), transparent 45%), linear-gradient(145deg, ${style.from}, ${style.to})`,
            fontSize: size * 0.34,
            filter: dead ? 'grayscale(1) brightness(0.55)' : undefined,
            border: `2px solid ${isMe ? '#F1F1F1' : 'rgb(255 255 255 / 0.25)'}`,
            textShadow: '0 2px 6px rgb(0 0 0 / 0.45)',
          }}
        >
          {style.pattern === 1 && <span className="absolute inset-0 opacity-25" style={{ background: 'repeating-linear-gradient(45deg, #fff 0 2px, transparent 2px 9px)' }} />}
          {style.pattern === 2 && <span className="absolute inset-0 opacity-20" style={{ background: 'radial-gradient(circle, #fff 1.5px, transparent 2px) 0 0/10px 10px' }} />}
          <span className="relative">{style.initials}</span>
        </span>

        {/* Dead: crimson slash */}
        {dead && (
          <motion.span
            className="absolute left-1/2 top-1/2 h-[3px] w-[120%] origin-center rounded-full bg-mafia shadow-[0_0_10px_#D62839]"
            initial={{ scaleX: 0, x: '-50%', y: '-50%', rotate: -35 }}
            animate={{ scaleX: 1, x: '-50%', y: '-50%', rotate: -35 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          />
        )}

        {/* Role chip (when known) */}
        {roleKnown && (
          <span
            className="absolute -bottom-1 -right-1 grid place-items-center rounded-full border-2 border-night-2"
            style={{ background: roleColor(player.role), width: size * 0.38, height: size * 0.38, color: '#15121a' }}
            title={roleName(player.role as never)}
          >
            <RoleIcon role={player.role as never} size={size * 0.24} strokeWidth={2.2} />
          </span>
        )}

        {/* Host crown */}
        {player.isHost && (
          <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-villager drop-shadow" title="Host">
            <CrownIcon size={Math.max(14, size * 0.28)} fill="currentColor" />
          </span>
        )}

        {/* Disconnected */}
        {!player.connected && (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/60" title="Reconnecting…">
            <motion.span animate={{ opacity: [0.4, 1, 0.4] }} transition={{ repeat: Infinity, duration: 1.2 }} className="text-white">
              <WifiOffIcon size={size * 0.4} />
            </motion.span>
          </span>
        )}

        {/* Ready / voted check */}
        {showReady && player.ready && player.alive && (
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -bottom-1 -left-1 grid place-items-center rounded-full bg-doctor text-night-2"
            style={{ width: size * 0.34, height: size * 0.34 }}
          >
            <CheckIcon size={size * 0.22} strokeWidth={3} />
          </motion.span>
        )}

        {/* Mafia teammates' live picks */}
        {!!markers?.length && (
          <span className="absolute -top-1 -left-2 flex -space-x-1.5">
            {markers.map((m) => (
              <motion.span
                key={m.id}
                initial={{ scale: 0, y: -6 }}
                animate={{ scale: 1, y: 0 }}
                className="grid h-5 w-5 place-items-center rounded-full border border-night-2 text-[9px] font-bold text-white"
                style={{ background: m.color, boxShadow: `0 0 8px ${m.color}` }}
                title={`${m.name} picked`}
              >
                {m.name.slice(0, 1).toUpperCase()}
              </motion.span>
            ))}
          </span>
        )}

        <AnimatePresence>{selected && reticle && <Reticle kind={reticle} color={accent} size={size} />}</AnimatePresence>

        {/* Detective stamp */}
        <AnimatePresence>
          {stamp && (
            <motion.span
              className="pointer-events-none absolute left-1/2 top-1/2 z-30 whitespace-nowrap rounded-md border-[3px] px-1.5 py-0.5 font-display text-[11px] font-extrabold tracking-widest"
              style={{
                color: stamp === 'MAFIA' ? '#D62839' : '#4CC9F0',
                borderColor: 'currentColor',
                background: 'rgb(5 5 12 / 0.75)',
                x: '-50%',
                y: '-50%',
              }}
              initial={{ scale: 3, opacity: 0, rotate: -24 }}
              animate={{ scale: 1, opacity: 1, rotate: -14 }}
              transition={{ type: 'spring', stiffness: 700, damping: 18 }}
            >
              {stamp}
            </motion.span>
          )}
        </AnimatePresence>
      </Tag>

      {/* Name */}
      <span
        className={`mt-1.5 flex max-w-[110%] items-center gap-1 truncate text-center text-xs font-medium ${dead ? 'text-fg-muted line-through decoration-mafia/70' : 'text-fg'}`}
        style={{ fontSize: Math.max(11, Math.min(13, size * 0.2)) }}
      >
        {player.isBot && <BotIcon size={11} className="shrink-0 opacity-70" />}
        <span className="truncate">{isMe ? 'You' : player.name}</span>
      </span>
    </div>
  );
}
