// A dark pine forest: three parallax treelines, fireflies, low mist and clouds
// sliding past the moon. By day, a misty green-gold morning with sun rays.
import { useMemo } from 'react';
import { DriftClouds, Fog, Moon, seeded, type SceneProps } from './shared';
import { ParticleCanvas } from './ParticleCanvas';

/** One SVG path holding a whole treeline of layered pines. */
function treeline(seed: number, count: number, minH: number, maxH: number, base = 300): string {
  const r = seeded(seed);
  let d = `M-20 ${base}`;
  const step = 1240 / count;
  for (let i = 0; i < count; i++) {
    const x = -20 + step * i + r() * step * 0.6;
    const h = minH + r() * (maxH - minH);
    const w = h * (0.42 + r() * 0.14);
    const tiers = 3 + Math.round(r() * 2);
    // left side, bottom tier up to the tip
    d += ` L${x - w / 2} ${base}`;
    for (let t = 0; t < tiers; t++) {
      const y = base - (h * (t + 1)) / (tiers + 0.4);
      const tw = (w / 2) * (1 - t / (tiers + 0.6));
      d += ` L${x - tw * 0.45} ${y + h * 0.05} L${x - tw * 0.9} ${y + h * 0.05}`;
    }
    d += ` L${x} ${base - h}`;
    for (let t = tiers - 1; t >= 0; t--) {
      const y = base - (h * (t + 1)) / (tiers + 0.4);
      const tw = (w / 2) * (1 - t / (tiers + 0.6));
      d += ` L${x + tw * 0.9} ${y + h * 0.05} L${x + tw * 0.45} ${y + h * 0.05}`;
    }
    d += ` L${x + w / 2} ${base}`;
  }
  return `${d} L1220 ${base} L1220 320 L-20 320 Z`;
}

const LAYERS = [
  { seed: 3, count: 26, h: [120, 210], cls: 'h-[40vh] min-h-56', night: '#0f2a2a', day: '#95ad88' },
  { seed: 5, count: 19, h: [130, 220], cls: 'h-[31vh] min-h-44', night: '#071916', day: '#5f805a' },
  { seed: 9, count: 13, h: [150, 240], cls: 'h-[22vh] min-h-32', night: '#010705', day: '#33502f' },
];

export function ForestScene({ time, reduced }: SceneProps) {
  const night = time !== 'day';
  const paths = useMemo(() => LAYERS.map((l) => treeline(l.seed, l.count, l.h[0], l.h[1])), []);
  return (
    <>
      <Moon visible={time === 'night'} reduced={reduced} />
      <DriftClouds color={night ? 'rgb(8 16 22 / 0.85)' : 'rgb(255 255 245 / 0.7)'} count={3} top={[2, 20]} />

      {/* sun rays through the canopy by day */}
      <div className="absolute inset-0 transition-opacity duration-[2000ms]" style={{ opacity: night ? 0 : 1 }}>
        {[-28, -18, -9, 2].map((deg, i) => (
          <div
            key={deg}
            className="nf-pulse absolute -left-[10%] -top-[10%] h-[140%] w-[18%] origin-top-left"
            style={{
              transform: `rotate(${deg}deg)`,
              background: 'linear-gradient(180deg, rgb(255 250 220 / 0.55), rgb(255 250 220 / 0))',
              animationDelay: `${-i * 1.3}s`,
              animationDuration: `${5 + i}s`,
              filter: 'blur(6px)',
            }}
          />
        ))}
      </div>

      {LAYERS.map((l, i) => (
        <svg key={l.seed} className={`absolute inset-x-0 bottom-0 w-full ${l.cls}`} viewBox="0 0 1200 320" preserveAspectRatio="xMidYMax slice" aria-hidden>
          <path d={paths[i]} fill={night ? l.night : l.day} style={{ transition: 'fill 2s ease' }} />
        </svg>
      ))}

      {/* stars stay above the treeline (top half); fireflies drift in front of the trees */}
      <ParticleCanvas reduced={reduced} starTop={0.5} mix={{ stars: time === 'night' ? 0.75 : 0, fireflies: night ? 1 : 0, dust: night ? 0 : 0.8 }} />
      <Fog density={night ? 0.9 : 0.6} high tint={night ? 'rgb(150 200 185 / 0.22)' : 'rgb(255 255 240 / 0.6)'} />
    </>
  );
}
