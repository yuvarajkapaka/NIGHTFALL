// Building blocks shared by the background scenes. Looping motion uses CSS
// keyframes (see index.css, all named nf-*), which are cheaper on phones than
// JS-driven animation and switch off automatically in reduced-motion mode.
import { motion } from 'framer-motion';
import type { CSSProperties } from 'react';

export type TimeOfDay = 'night' | 'day' | 'end';

export interface SceneProps {
  time: TimeOfDay;
  reduced: boolean;
}

/** Deterministic RNG so procedurally drawn skylines are the same every render. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Small moon tucked into the top bar's free gap on phones; larger on desktop. */
export function Moon({ visible, reduced, className = 'left-[33%] top-[1.25%] sm:left-[80%] sm:top-[9%]' }: { visible: boolean; reduced: boolean; className?: string }) {
  return (
    <motion.div
      className={`absolute ${className}`}
      initial={false}
      animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 140 }}
      transition={{ duration: reduced ? 0.2 : 2.2, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="nf-moon-drift">
        <div className="absolute -inset-10 rounded-full sm:-inset-16" style={{ background: 'radial-gradient(circle, rgb(233 216 166 / 0.28), transparent 65%)' }} />
        <svg viewBox="0 0 100 100" className="relative h-10 w-10 sm:h-[78px] sm:w-[78px]" aria-hidden>
          <defs>
            <radialGradient id="moonFace" cx="40%" cy="35%" r="70%">
              <stop offset="0%" stopColor="#fffbea" />
              <stop offset="70%" stopColor="#e9d8a6" />
              <stop offset="100%" stopColor="#c9b27a" />
            </radialGradient>
          </defs>
          <circle cx="50" cy="50" r="46" fill="url(#moonFace)" />
          <circle cx="36" cy="40" r="7" fill="#c9b27a" opacity="0.45" />
          <circle cx="62" cy="62" r="10" fill="#c9b27a" opacity="0.35" />
          <circle cx="64" cy="30" r="4" fill="#c9b27a" opacity="0.4" />
          <circle cx="40" cy="70" r="3.5" fill="#c9b27a" opacity="0.35" />
        </svg>
      </div>
    </motion.div>
  );
}

/** Warm sun glow rising from the horizon by day. */
export function Sun({ visible, reduced, color = '255 244 214', bottom = '18%' }: { visible: boolean; reduced: boolean; color?: string; bottom?: string }) {
  return (
    <motion.div
      className="absolute left-1/2 -translate-x-1/2"
      style={{ bottom }}
      initial={false}
      animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 220 }}
      transition={{ duration: reduced ? 0.2 : 2.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="h-64 w-64 rounded-full" style={{ background: `radial-gradient(circle, rgb(${color} / 0.95) 0%, rgb(${color} / 0.5) 28%, rgb(${color} / 0.14) 55%, transparent 70%)` }} />
    </motion.div>
  );
}

/** Low, rolling fog banks: blurred gradients drifting at different speeds. */
export function Fog({ density, tint, high = false }: { density: number; tint: string; high?: boolean }) {
  const layers = [
    { bottom: '-6%', height: '38%', dur: 70, rev: false, op: 0.55 },
    { bottom: high ? '14%' : '6%', height: '30%', dur: 95, rev: true, op: 0.4 },
    { bottom: high ? '30%' : '18%', height: '22%', dur: 130, rev: false, op: 0.25 },
  ];
  return (
    <motion.div className="absolute inset-0" initial={false} animate={{ opacity: density }} transition={{ duration: 2.5 }}>
      {layers.map((l, i) => (
        <div
          key={i}
          className="nf-fog absolute left-[-50%] w-[200%]"
          style={{
            bottom: l.bottom,
            height: l.height,
            opacity: l.op,
            filter: 'blur(28px)',
            animationDuration: `${l.dur}s`,
            animationDirection: l.rev ? 'reverse' : 'normal',
            background: `radial-gradient(40% 60% at 20% 60%, ${tint}, transparent 70%), radial-gradient(35% 55% at 55% 50%, ${tint}, transparent 70%), radial-gradient(40% 60% at 85% 60%, ${tint}, transparent 70%)`,
          }}
        />
      ))}
    </motion.div>
  );
}

/** Soft cloud banks drifting across the upper sky. */
export function DriftClouds({ color, count = 3, top = [4, 26], opacity = 1 }: { color: string; count?: number; top?: [number, number]; opacity?: number }) {
  const r = seeded(count * 97 + top[0]);
  return (
    <motion.div className="absolute inset-0" initial={false} animate={{ opacity }} transition={{ duration: 2 }}>
      {Array.from({ length: count }, (_, i) => {
        const dur = 70 + r() * 70;
        const style: CSSProperties = {
          top: `${top[0] + r() * (top[1] - top[0])}%`,
          width: `${55 + r() * 45}vw`,
          height: `${8 + r() * 8}vh`,
          background: `radial-gradient(50% 50% at 50% 50%, ${color}, transparent 70%)`,
          filter: 'blur(10px)',
          animation: `nf-drift ${dur}s linear ${-r() * dur}s infinite`,
        };
        return <div key={i} className="absolute left-0" style={style} />;
      })}
    </motion.div>
  );
}

const BAT = 'M20 10C16 4 10 2 2 4c4 2 5 5 4 8 3-2 6-1 8 1 2-2 4-2 6 0 2-2 4-2 6 0 2-2 5-3 8-1-1-3 0-6 4-8-8-2-14 0-18 6z';
const CROW = 'M2 9q8-7 16-1 1-2 2-2t2 2q8-6 16 1-8-3-15 2-1 2-3 2t-3-2Q10 6 2 9z';

/** Bats (night) or crows (day) crossing the sky on looping flight paths. */
export function Flyers({ kind, count, color, visible }: { kind: 'bat' | 'crow'; count: number; color: string; visible: boolean }) {
  const r = seeded(kind === 'bat' ? 11 : 23);
  return (
    <motion.div className="absolute inset-0" initial={false} animate={{ opacity: visible ? 1 : 0 }} transition={{ duration: 1.5 }}>
      {Array.from({ length: count }, (_, i) => {
        const dur = (kind === 'bat' ? 14 : 24) + r() * 14;
        const size = (kind === 'bat' ? 22 : 26) + r() * 18;
        const flip = r() > 0.5;
        return (
          <div key={i} className="absolute left-0" style={{ top: `${6 + r() * 34}%`, transform: flip ? 'scaleX(-1)' : undefined, width: '100%', height: 0 }}>
            <div className="nf-fly absolute left-0" style={{ animationDuration: `${dur}s`, animationDelay: `${-r() * dur}s` }}>
              <svg viewBox="0 0 40 20" width={size} height={size / 2} aria-hidden>
                <path className={kind === 'bat' ? 'nf-flap' : 'nf-flap-slow'} d={kind === 'bat' ? BAT : CROW} fill={color} style={{ animationDelay: `${-r()}s` }} />
              </svg>
            </div>
          </div>
        );
      })}
    </motion.div>
  );
}
