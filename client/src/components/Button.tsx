import { motion, type HTMLMotionProps } from 'framer-motion';
import { useState, type PointerEvent, type ReactNode } from 'react';
import { play } from '../fx/sound';
import { haptic } from '../lib/haptics';

type Variant = 'primary' | 'ghost' | 'danger' | 'role';

interface Props extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: Variant;
  size?: 'md' | 'lg';
  /** Accent color for `role` variant. */
  color?: string;
  pulse?: boolean;
  loading?: boolean;
  children: ReactNode;
}

interface Ripple {
  id: number;
  x: number;
  y: number;
}

const variants: Record<Variant, string> = {
  primary: 'bg-villager text-charcoal shadow-[0_8px_30px_rgb(233_216_166/0.35)]',
  ghost: 'glass text-fg',
  danger: 'bg-mafia text-white shadow-[0_8px_30px_rgb(214_40_57/0.45)]',
  role: 'text-charcoal',
};

/** Tactile button: press-down scale, ripple, haptic tick and click sound. */
export function Button({ variant = 'primary', size = 'lg', color, pulse, loading, className = '', children, disabled, onPointerDown, style, ...rest }: Props) {
  const [ripples, setRipples] = useState<Ripple[]>([]);

  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (!disabled) {
      const r = e.currentTarget.getBoundingClientRect();
      const ripple = { id: Date.now(), x: e.clientX - r.left, y: e.clientY - r.top };
      setRipples((rs) => [...rs, ripple]);
      setTimeout(() => setRipples((rs) => rs.filter((x) => x.id !== ripple.id)), 650);
      haptic(10);
      play('click');
    }
    onPointerDown?.(e);
  };

  return (
    <motion.button
      whileTap={disabled ? undefined : { scale: 0.95 }}
      whileHover={disabled ? undefined : { y: -1 }}
      animate={pulse && !disabled ? { scale: [1, 1.04, 1] } : { scale: 1 }}
      transition={pulse ? { repeat: Infinity, duration: 1.8, ease: 'easeInOut' } : { type: 'spring', stiffness: 500, damping: 30 }}
      disabled={disabled || loading}
      onPointerDown={down}
      style={variant === 'role' ? { background: color, boxShadow: `0 8px 30px ${color}66`, ...style } : style}
      className={`relative overflow-hidden rounded-2xl font-semibold tracking-wide select-none transition-opacity disabled:cursor-not-allowed disabled:opacity-45 ${
        size === 'lg' ? 'min-h-14 px-6 text-base' : 'min-h-11 px-4 text-sm'
      } ${variants[variant]} ${className}`}
      {...rest}
    >
      <span className={`relative z-10 inline-flex items-center justify-center gap-2 ${loading ? 'opacity-0' : ''}`}>{children}</span>
      {loading && (
        <span className="absolute inset-0 z-10 grid place-items-center" aria-label="Loading">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
        </span>
      )}
      {ripples.map((r) => (
        <motion.span
          key={r.id}
          className="pointer-events-none absolute rounded-full bg-white/40"
          style={{ left: r.x, top: r.y, width: 16, height: 16, marginLeft: -8, marginTop: -8 }}
          initial={{ scale: 0, opacity: 0.6 }}
          animate={{ scale: 18, opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      ))}
    </motion.button>
  );
}
