// 1940s crime-movie streets: rain, a flickering street lamp, a neon hotel sign,
// lit windows in a procedural skyline and wet reflections on the street.
// Key props sit in the middle of the 1200-wide viewBox (x ≈ 360–840), which is
// the part a portrait phone actually shows.
import { useMemo } from 'react';
import { Fog, seeded, type SceneProps } from './shared';
import { ParticleCanvas } from './ParticleCanvas';

const GROUND = 372;

interface Building {
  d: string;
  windows: { x: number; y: number; blue: boolean; flicker: boolean }[];
}

function skyline(seed: number, minW: number, maxW: number, minH: number, maxH: number, litChance: number): Building {
  const r = seeded(seed);
  let d = '';
  const windows: Building['windows'] = [];
  for (let x = -20; x < 1220; ) {
    const bw = minW + r() * (maxW - minW);
    const top = GROUND - (minH + r() * (maxH - minH));
    d += `M${x} ${GROUND}V${top}H${x + bw}V${GROUND}Z`;
    if (r() < 0.3) d += `M${x + bw * 0.5 - 1} ${top}v-${18 + r() * 26}h2V${top}Z`; // antenna
    if (r() < 0.25) d += `M${x + bw * 0.15} ${top}v-10h${bw * 0.7}v10Z`; // stepped roof
    for (let wx = x + 8; wx < x + bw - 10; wx += 14) {
      for (let wy = top + 14; wy < GROUND - 16; wy += 20) {
        if (r() < litChance) windows.push({ x: wx, y: wy, blue: r() < 0.12, flicker: r() < 0.08 });
      }
    }
    x += bw + 2;
  }
  return { d, windows };
}

export function NoirScene({ time, reduced }: SceneProps) {
  const night = time !== 'day';
  const far = useMemo(() => skyline(7, 60, 140, 170, 330, 0.07), []);
  const near = useMemo(() => skyline(19, 90, 170, 90, 220, 0.13), []);
  const fade = { transition: 'fill 2s ease, opacity 2s ease' };

  return (
    <>
      <svg className="absolute inset-x-0 bottom-0 h-[46vh] min-h-64 w-full" viewBox="0 0 1200 400" preserveAspectRatio="xMidYMax slice" aria-hidden>
        <defs>
          <filter id="noirGlow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="noirBlur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="4" />
          </filter>
          <linearGradient id="noirCone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffcf7a" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ffcf7a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="noirStreet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={night ? '#101820' : '#7a6b59'} />
            <stop offset="100%" stopColor={night ? '#030507' : '#5a4d40'} />
          </linearGradient>
        </defs>

        {/* far skyline */}
        <path d={far.d} fill={night ? '#0d1722' : '#9d8d77'} style={fade} />
        <g style={{ opacity: night ? 0.5 : 0, ...fade }}>
          {far.windows.map((w, i) => (
            <rect key={i} x={w.x} y={w.y} width="5" height="8" fill={w.blue ? '#86b6ff' : '#f2b05e'} className={w.flicker ? 'nf-flicker' : undefined} />
          ))}
        </g>

        {/* near skyline */}
        <path d={near.d} fill={night ? '#04060a' : '#6c5d4c'} style={fade} />
        <g style={{ opacity: night ? 0.85 : 0, ...fade }}>
          {near.windows.map((w, i) => (
            <rect key={i} x={w.x} y={w.y} width="6" height="9" fill={w.blue ? '#86b6ff' : '#f6b866'} className={w.flicker ? 'nf-flicker' : undefined} />
          ))}
        </g>

        {/* water tower */}
        <g fill={night ? '#04060a' : '#6c5d4c'} style={fade}>
          <path d="M588 206h44l-4 -34h-36z" />
          <path d="M594 172l16-14 16 14z" />
          <rect x="593" y="206" width="3" height="40" />
          <rect x="624" y="206" width="3" height="40" />
        </g>

        {/* neon HOTEL sign */}
        <g className={night ? 'nf-neon' : undefined} style={{ opacity: night ? 1 : 0.35, ...fade }}>
          <rect x="722" y="196" width="28" height="98" rx="3" fill="#0a0507" stroke="#ff3355" strokeWidth="1.5" filter="url(#noirGlow)" />
          {'HOTEL'.split('').map((ch, i) => (
            <text key={ch + i} x="736" y={216 + i * 18} textAnchor="middle" fontSize="14" fontWeight="700" fontFamily="Cinzel, serif" fill="#ff4d6a" filter="url(#noirGlow)">
              {ch}
            </text>
          ))}
        </g>

        {/* street */}
        <rect x="-20" y={GROUND} width="1240" height="40" fill="url(#noirStreet)" />
        {night && (
          <>
            <rect className="nf-shimmer" x="452" y={GROUND + 3} width="36" height="26" fill="#ffcf7a" opacity="0.5" filter="url(#noirBlur)" />
            <rect className="nf-shimmer" x="727" y={GROUND + 3} width="18" height="24" fill="#ff3355" opacity="0.55" filter="url(#noirBlur)" style={{ animationDuration: "4.5s" }} />
          </>
        )}

        {/* street lamp */}
        <g fill={night ? '#020304' : '#4a3f34'} style={fade}>
          <rect x="468" y="178" width="5" height={GROUND - 178} />
          <rect x="462" y={GROUND - 8} width="17" height="8" rx="2" />
          <path d="M470 182q0-14 26-14h6v6h-6q-20 0-20 8z" />
          <path d="M494 172h20l-4 12h-12z" />
        </g>
        <g className={night ? 'nf-flicker' : undefined} style={{ opacity: night ? 1 : 0, animationDuration: '11s', ...fade }}>
          <circle cx="504" cy="186" r="16" fill="#ffd894" opacity="0.55" filter="url(#noirBlur)" />
          <path d={`M498 186h12l58 ${GROUND - 186}h-128z`} fill="url(#noirCone)" />
        </g>
      </svg>

      <ParticleCanvas reduced={reduced} mix={{ rain: time === 'night' ? 1 : time === 'day' ? 0.45 : 0.7 }} />
      <Fog density={night ? 0.7 : 0.5} tint={night ? 'rgb(110 130 160 / 0.28)' : 'rgb(240 230 215 / 0.6)'} />
      {time === 'night' && !reduced && <div className="nf-lightning absolute inset-0 opacity-0" style={{ background: 'rgb(205 220 255)' }} />}
    </>
  );
}
