// The living background: crossfading skies, twinkling stars, a drifting moon,
// rolling fog, daylight dust motes and a village silhouette. One canvas
// draws stars + dust; everything else is CSS / SVG layers.
import { motion } from 'framer-motion';
import { useEffect, useRef } from 'react';
import type { Winner } from '@nightfall/shared';
import { useReducedMotion } from '../hooks/useReducedMotion';

export type TimeOfDay = 'night' | 'day' | 'end';

const SKIES = {
  night: 'linear-gradient(180deg, #0B0B1A 0%, #090916 55%, #05050C 100%)',
  day: 'linear-gradient(180deg, #F4A261 0%, #EE8959 50%, #E76F51 100%)',
  MAFIA: 'radial-gradient(120% 90% at 50% 20%, #7a0f1c 0%, #3a0710 55%, #12030a 100%)',
  VILLAGE: 'radial-gradient(120% 90% at 50% 20%, #fbe7b0 0%, #E9C46A 50%, #c98f3c 100%)',
  JESTER: 'radial-gradient(120% 90% at 50% 20%, #5b2a8c 0%, #2c1150 55%, #0e0620 100%)',
} as const;

type SkyKey = keyof typeof SKIES;

interface Mote {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  drift: number;
}

function SkyCanvas({ time, reduced }: { time: TimeOfDay; reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const mode = useRef(time);
  mode.current = time;

  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    let w = 0;
    let h = 0;
    let raf = 0;
    let stars: Mote[] = [];
    let dust: Mote[] = [];
    let starAlpha = mode.current === 'night' ? 1 : 0;
    let dustAlpha = mode.current === 'day' ? 1 : 0;

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const area = (w * h) / 9000;
      stars = Array.from({ length: Math.min(220, Math.round(area * 1.4)) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h * 0.75,
        r: Math.random() * 1.3 + 0.2,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 1.6,
        drift: 0,
      }));
      dust = Array.from({ length: Math.min(70, Math.round(area * 0.5)) }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 2 + 0.6,
        phase: Math.random() * Math.PI * 2,
        speed: 0.1 + Math.random() * 0.35,
        drift: (Math.random() - 0.5) * 0.25,
      }));
    };

    const draw = (t: number) => {
      const s = t / 1000;
      // ease alphas toward the current time of day (smooth crossfade)
      starAlpha += ((mode.current === 'night' ? 1 : 0) - starAlpha) * 0.03;
      dustAlpha += ((mode.current === 'day' ? 1 : mode.current === 'end' ? 0.5 : 0) - dustAlpha) * 0.03;
      ctx.clearRect(0, 0, w, h);

      if (starAlpha > 0.01) {
        for (const st of stars) {
          const tw = reduced ? 0.8 : 0.55 + 0.45 * Math.sin(s * st.speed + st.phase);
          ctx.globalAlpha = starAlpha * tw;
          ctx.fillStyle = '#fff8e7';
          ctx.beginPath();
          ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (dustAlpha > 0.01) {
        ctx.fillStyle = '#fff3d6';
        for (const d of dust) {
          if (!reduced) {
            d.y -= d.speed;
            d.x += d.drift + Math.sin(s * 0.6 + d.phase) * 0.15;
            if (d.y < -10) d.y = h + 10;
            if (d.x < -10) d.x = w + 10;
            if (d.x > w + 10) d.x = -10;
          }
          ctx.globalAlpha = dustAlpha * (0.25 + 0.35 * Math.sin(s + d.phase) ** 2);
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(draw);
    };

    resize();
    window.addEventListener('resize', resize);
    raf = requestAnimationFrame(draw);
    // Pause when the tab is hidden to save battery.
    const vis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) raf = requestAnimationFrame(draw);
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [reduced]);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}

function Moon({ visible, reduced }: { visible: boolean; reduced: boolean }) {
  return (
    <motion.div
      id="sky-moon"
      className="absolute left-[33%] top-[1.25%] sm:left-[80%] sm:top-[9%]"
      initial={false}
      animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 140 }}
      transition={{ duration: 2.2, ease: [0.16, 1, 0.3, 1] }}
    >
      <motion.div animate={reduced ? undefined : { x: [0, 16, 0], y: [0, 10, 0] }} transition={{ repeat: Infinity, duration: 180, ease: 'easeInOut' }}>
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
      </motion.div>
    </motion.div>
  );
}

function Sun({ visible }: { visible: boolean }) {
  return (
    <motion.div
      id="sky-sun"
      className="absolute left-1/2 -translate-x-1/2"
      style={{ bottom: '18%' }}
      initial={false}
      animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : 220 }}
      transition={{ duration: 2.4, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="h-64 w-64 rounded-full" style={{ background: 'radial-gradient(circle, rgb(255 244 214 / 0.95) 0%, rgb(255 214 150 / 0.55) 28%, rgb(255 190 120 / 0.15) 55%, transparent 70%)' }} />
    </motion.div>
  );
}

/** Low, rolling fog banks: blurred gradients drifting at different speeds. */
function Fog({ density, reduced, tint }: { density: number; reduced: boolean; tint: string }) {
  const layers = [
    { bottom: '-6%', height: '38%', dur: 70, dir: 1, op: 0.55 },
    { bottom: '6%', height: '30%', dur: 95, dir: -1, op: 0.4 },
    { bottom: '18%', height: '22%', dur: 130, dir: 1, op: 0.25 },
  ];
  return (
    <motion.div className="absolute inset-0" initial={false} animate={{ opacity: density }} transition={{ duration: 2.5 }}>
      {layers.map((l, i) => (
        <motion.div
          key={i}
          className="absolute left-[-50%] w-[200%]"
          style={{
            bottom: l.bottom,
            height: l.height,
            opacity: l.op,
            filter: 'blur(28px)',
            background: `radial-gradient(40% 60% at 20% 60%, ${tint}, transparent 70%), radial-gradient(35% 55% at 55% 50%, ${tint}, transparent 70%), radial-gradient(40% 60% at 85% 60%, ${tint}, transparent 70%)`,
          }}
          animate={reduced ? undefined : { x: l.dir > 0 ? ['0%', '25%', '0%'] : ['0%', '-25%', '0%'] }}
          transition={{ repeat: Infinity, duration: l.dur, ease: 'easeInOut' }}
        />
      ))}
    </motion.div>
  );
}

/** Noir village rooftops along the horizon. */
function Village({ time }: { time: TimeOfDay }) {
  const fill = time === 'day' ? '#5a2a2a' : '#03030a';
  return (
    <svg className="absolute inset-x-0 bottom-0 h-[16vh] min-h-24 w-full" viewBox="0 0 1200 160" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <path
        style={{ transition: 'fill 2s ease' }}
        fill={fill}
        d="M0 160V112l40-24 40 24v-16h30V70l38-30 38 30v42h24V88l52-36 52 36v24h20V60h14V40h10v20h14v52h36V92l46-34 46 34v20h28V76l34-26 34 26v36h22V98l40-28 40 28v14h30V58l50-34 50 34v54h24V84l36-26 36 26v28h40V96l44-32 44 32v16h40V80l30-22 30 22v80z"
      />
      {/* lit windows */}
      {[
        [178, 98],
        [258, 74],
        [452, 100],
        [622, 86],
        [790, 70],
        [905, 98],
        [1050, 102],
      ].map(([x, y], i) => (
        <rect key={i} x={x} y={y} width="8" height="10" rx="1" fill="#F4A261" style={{ opacity: time === 'night' ? (i % 3 === 0 ? 0.9 : 0.55) : 0.2, transition: 'opacity 2s ease' }} />
      ))}
    </svg>
  );
}

export function Atmosphere({ time, winner, ghost }: { time: TimeOfDay; winner: Winner | null; ghost: boolean }) {
  const reduced = useReducedMotion();
  const active: SkyKey = time === 'end' && winner ? winner : time === 'day' ? 'day' : 'night';
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      {(Object.keys(SKIES) as SkyKey[]).map((k) => (
        <motion.div key={k} className="absolute inset-0" style={{ background: SKIES[k] }} initial={false} animate={{ opacity: active === k ? 1 : 0 }} transition={{ duration: reduced ? 0.2 : 1.8, ease: 'easeInOut' }} />
      ))}
      <SkyCanvas time={time} reduced={reduced} />
      <Moon visible={time === 'night'} reduced={reduced} />
      <Sun visible={time === 'day'} />
      <Village time={time} />
      <Fog density={time === 'night' ? 1 : time === 'day' ? 0.35 : 0.5} reduced={reduced} tint={time === 'day' ? 'rgb(255 236 210 / 0.7)' : 'rgb(150 150 200 / 0.35)'} />
      {/* edge vignette */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(120% 90% at 50% 40%, transparent 55%, rgb(0 0 0 / 0.55) 100%)' }} />
      {/* ghost (spectator) tint */}
      <motion.div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, rgb(120 130 200 / 0.22), rgb(40 40 80 / 0.35))', backdropFilter: 'saturate(0.5)' }} initial={false} animate={{ opacity: ghost ? 1 : 0 }} transition={{ duration: 1.5 }} />
    </div>
  );
}
