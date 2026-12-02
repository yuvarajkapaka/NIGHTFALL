// Illustrated role cards: original SVG art, one per role.
import { ROLE_INFO, type Role } from '@nightfall/shared';
import type { CSSProperties } from 'react';

function Emblem({ role, color }: { role: Role; color: string }) {
  const s = { stroke: color, strokeWidth: 2.2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (role) {
    case 'MAFIA':
      return (
        <g>
          {/* fedora */}
          <path d="M22 50c6-3 50-3 56 0-4 4-52 4-56 0z" fill={color} opacity={0.9} />
          <path d="M33 48c0-14 4-22 17-22s17 8 17 22" fill={color} opacity={0.75} />
          <path d="M33 42c10 3 24 3 34 0" stroke="#05050C" strokeWidth={3} fill="none" />
          {/* mask eyes */}
          <path d="M34 60c5-4 11-4 14 0-3 4-11 4-14 0zM52 60c3-4 9-4 14 0-5 4-11 4-14 0z" fill={color} />
          {/* dagger */}
          <path d="M50 66v22" {...s} />
          <path d="M44 70h12" {...s} />
          <path d="M50 88l-2 4h4z" fill={color} />
          <circle cx="57" cy="90" r="1.8" fill={color} />
        </g>
      );
    case 'DOCTOR':
      return (
        <g>
          <path d="M50 20 28 28v18c0 15 10 26 22 31 12-5 22-16 22-31V28z" {...s} fill={`${color}22`} />
          <path d="M50 36v24M38 48h24" stroke={color} strokeWidth={6} strokeLinecap="round" />
          {/* laurels */}
          <path d="M24 70c4 8 12 13 22 15M76 70c-4 8-12 13-22 15" {...s} />
          {[0, 1, 2].map((i) => (
            <g key={i}>
              <ellipse cx={27 + i * 5} cy={73 + i * 4} rx="3.5" ry="1.8" fill={color} transform={`rotate(40 ${27 + i * 5} ${73 + i * 4})`} />
              <ellipse cx={73 - i * 5} cy={73 + i * 4} rx="3.5" ry="1.8" fill={color} transform={`rotate(-40 ${73 - i * 5} ${73 + i * 4})`} />
            </g>
          ))}
        </g>
      );
    case 'DETECTIVE':
      return (
        <g>
          {/* eye */}
          <path d="M22 46c10-12 34-12 44 0-10 12-34 12-44 0z" {...s} />
          <circle cx="44" cy="46" r="6" fill={color} />
          <circle cx="46" cy="44" r="1.8" fill="#05050C" />
          {/* magnifier */}
          <circle cx="52" cy="56" r="17" {...s} strokeWidth={3} fill={`${color}14`} />
          <path d="M64 68l14 14" stroke={color} strokeWidth={6} strokeLinecap="round" />
          <path d="M43 50a10 10 0 0 1 7-5" {...s} opacity={0.7} />
        </g>
      );
    case 'VILLAGER':
      return (
        <g>
          {/* cottage */}
          <path d="M26 52 50 32l24 20" {...s} />
          <path d="M31 48v32h38V48" {...s} fill={`${color}14`} />
          <rect x="44" y="62" width="12" height="18" rx="1" {...s} />
          <rect x="35" y="54" width="8" height="8" fill={color} opacity={0.9} />
          <rect x="57" y="54" width="8" height="8" fill={color} opacity={0.9} />
          <path d="M60 36v-8h6v13" {...s} />
          {/* wheat */}
          <path d="M18 84c2-10 2-18 0-26M82 84c-2-10-2-18 0-26" {...s} />
          <path d="M18 64l-4-3M18 70l-4-3M18 64l4-3M18 70l4-3M82 64l-4-3M82 70l-4-3M82 64l4-3M82 70l4-3" {...s} strokeWidth={1.6} />
        </g>
      );
    case 'JESTER':
      return (
        <g>
          <path d="M26 58c2-16 10-24 24-24s22 8 24 24" {...s} fill={`${color}22`} />
          <path d="M50 34 34 16 20 30M50 34l16-18 14 14M50 34V14" {...s} />
          <circle cx="20" cy="31" r="3" fill={color} />
          <circle cx="80" cy="31" r="3" fill={color} />
          <circle cx="50" cy="12" r="3" fill={color} />
          {/* grinning mask */}
          <path d="M30 60c0 14 9 24 20 24s20-10 20-24z" {...s} />
          <path d="M37 66c3-3 7-3 9 0M54 66c2-3 6-3 9 0" {...s} />
          <path d="M38 74c6 6 18 6 24 0" {...s} />
        </g>
      );
  }
}

interface CardProps {
  role: Role;
  width?: number;
  className?: string;
  style?: CSSProperties;
  compact?: boolean;
}

/** Card face: frame, emblem, name, team, goal. */
export function RoleCardFace({ role, width = 240, className = '', style, compact }: CardProps) {
  const info = ROLE_INFO[role];
  const c = info.color;
  return (
    <div
      className={`relative overflow-hidden rounded-[22px] text-ink ${className}`}
      style={{
        width,
        aspectRatio: '5 / 7',
        background: `radial-gradient(120% 70% at 50% 30%, ${c}33, transparent 60%), linear-gradient(170deg, #17172e, #07070f)`,
        boxShadow: `0 0 0 1px ${c}88, inset 0 0 0 6px #0b0b1a, inset 0 0 0 7px ${c}55, 0 20px 60px rgb(0 0 0 / 0.6), 0 0 40px ${c}40`,
        ...style,
      }}
    >
      {/* corner ornaments */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden>
        {[
          [8, 8, 0],
          [92, 8, 90],
          [92, 132, 180],
          [8, 132, 270],
        ].map(([x, y, r]) => (
          <path key={`${x}${y}`} d="M0 10V2a2 2 0 0 1 2-2h8M3 6c2-2 3-3 6-3" transform={`translate(${x} ${y}) rotate(${r}) translate(-2 -2)`} stroke={c} strokeWidth="0.8" fill="none" opacity="0.8" />
        ))}
      </svg>
      <div className="relative flex h-full flex-col items-center px-[9%] pb-[8%] pt-[10%] text-center">
        <span className="text-[10px] font-semibold uppercase tracking-[0.35em]" style={{ color: c, fontSize: width * 0.045 }}>
          {info.team}
        </span>
        <svg viewBox="0 0 100 100" className="my-[4%] w-[78%] drop-shadow-[0_0_12px_rgb(0_0_0_/_0.6)]" aria-hidden>
          <circle cx="50" cy="52" r="44" fill="none" stroke={c} strokeOpacity="0.25" strokeDasharray="2 3" />
          <Emblem role={role} color={c} />
        </svg>
        <h3 className="font-display font-extrabold tracking-[0.12em] text-glow" style={{ color: c, fontSize: width * 0.12 }}>
          {info.name.toUpperCase()}
        </h3>
        {!compact && (
          <p className="mt-auto leading-snug text-ink/80" style={{ fontSize: Math.max(11, width * 0.052) }}>
            {info.power}
          </p>
        )}
      </div>
    </div>
  );
}

/** Card back: moonlit pattern, shown before the flip. */
export function RoleCardBack({ width = 240, className = '', style }: Omit<CardProps, 'role'>) {
  return (
    <div
      className={`relative overflow-hidden rounded-[22px] ${className}`}
      style={{
        width,
        aspectRatio: '5 / 7',
        background: 'linear-gradient(165deg, #1b1b38, #08081a)',
        boxShadow: '0 0 0 1px #E9D8A666, inset 0 0 0 6px #0b0b1a, inset 0 0 0 7px #E9D8A644, 0 20px 60px rgb(0 0 0 / 0.6)',
        ...style,
      }}
    >
      <svg viewBox="0 0 100 140" className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <pattern id="diamonds" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="10" height="10" fill="none" stroke="#E9D8A6" strokeOpacity="0.08" />
          </pattern>
        </defs>
        <rect x="10" y="10" width="80" height="120" rx="6" fill="url(#diamonds)" stroke="#E9D8A6" strokeOpacity="0.35" />
        <circle cx="50" cy="62" r="20" fill="none" stroke="#E9D8A6" strokeOpacity="0.45" />
        <path d="M58 48a16 16 0 1 0 6 26 13 13 0 0 1-6-26z" fill="#E9D8A6" opacity="0.9" />
        <text x="50" y="104" textAnchor="middle" fill="#E9D8A6" fontFamily="Cinzel, serif" fontSize="7.5" letterSpacing="2.4" opacity="0.85">
          NIGHTFALL
        </text>
      </svg>
    </div>
  );
}
