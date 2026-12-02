import { motion } from 'framer-motion';
import { useReducedMotion } from '../hooks/useReducedMotion';

/** The village fire at the center of the circle (pure SVG + motion). */
export function Campfire({ size = 96, dim = false }: { size?: number; dim?: boolean }) {
  const reduced = useReducedMotion();
  const flicker = (d: number, s: number[]) =>
    reduced ? {} : { animate: { scaleY: s, scaleX: s.map((v) => 2 - v) }, transition: { repeat: Infinity, duration: d, ease: 'easeInOut' as const } };
  return (
    <div className="relative" style={{ width: size, height: size }} aria-hidden>
      <motion.div
        className="absolute inset-[-40%] rounded-full"
        style={{ background: 'radial-gradient(circle, rgb(244 162 97 / 0.45), rgb(231 111 81 / 0.12) 45%, transparent 70%)' }}
        animate={reduced ? undefined : { opacity: dim ? [0.25, 0.4, 0.25] : [0.7, 1, 0.75, 0.95, 0.7], scale: [1, 1.05, 0.98, 1.03, 1] }}
        transition={{ repeat: Infinity, duration: 2.6 }}
      />
      <svg viewBox="0 0 100 100" className="relative h-full w-full overflow-visible" style={{ opacity: dim ? 0.45 : 1 }}>
        {/* logs */}
        <rect x="22" y="78" width="56" height="9" rx="4.5" fill="#5a3a2a" transform="rotate(-12 50 82)" />
        <rect x="22" y="78" width="56" height="9" rx="4.5" fill="#6b4632" transform="rotate(12 50 82)" />
        {/* flames */}
        <motion.path d="M50 18c10 16 22 26 22 44a22 22 0 0 1-44 0c0-12 8-18 10-28 4 8 6 10 8 12 0-10 2-18 4-28z" fill="#E76F51" style={{ originX: '50%', originY: '90%' }} {...flicker(0.9, [1, 1.08, 0.95, 1])} />
        <motion.path d="M50 36c6 10 14 16 14 28a14 14 0 0 1-28 0c0-8 5-12 7-18 2 5 4 6 5 7 0-6 1-11 2-17z" fill="#F4A261" style={{ originX: '50%', originY: '90%' }} {...flicker(0.7, [1, 0.92, 1.1, 1])} />
        <motion.path d="M50 52c3 6 8 10 8 16a8 8 0 0 1-16 0c0-5 3-8 4-11 1 2 2 3 3 4 0-3 0-6 1-9z" fill="#FFE8A3" style={{ originX: '50%', originY: '90%' }} {...flicker(0.5, [1, 1.12, 0.9, 1])} />
      </svg>
    </div>
  );
}
