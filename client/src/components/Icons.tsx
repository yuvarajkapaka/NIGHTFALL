// Original line-art icons (no third-party art).
import type { Role } from '@nightfall/shared';
import type { SVGProps } from 'react';

type P = SVGProps<SVGSVGElement> & { size?: number };
const base = (size = 24, p: P) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...p,
});

export const DaggerIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M14.5 3.5 20.5 3.5 20.5 9.5 10 20l-3.5-3.5z" />
    <path d="M6.5 13.5l4 4M4 20l2.5-2.5M3.5 16.5l4 4" />
  </svg>
);
export const ShieldIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z" />
    <path d="M12 8.5v6M9 11.5h6" />
  </svg>
);
export const MagnifierIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="m15 15 5.5 5.5M8 8.5a3 3 0 0 1 3-1.5" />
  </svg>
);
export const LanternIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M9 4h6M12 2v2M8 7h8l-1 11H9z" />
    <path d="M7 18h10M12 10.5c1.2 1.3 1.2 3 0 4.5-1.2-1.5-1.2-3.2 0-4.5z" />
  </svg>
);
export const JesterIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M4 18c1-6 4-9 8-9s7 3 8 9z" />
    <path d="M12 9 8 4 4 7M12 9l4-5 4 3M12 9v-6" />
    <circle cx="4" cy="7" r="1" /><circle cx="20" cy="7" r="1" /><circle cx="12" cy="3" r="1" />
    <path d="M4 18h16v2H4z" />
  </svg>
);
export const MoonIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />
  </svg>
);
export const SunIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);
export const CrosshairIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="2.5" />
    <path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5" />
  </svg>
);
export const CrownIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 10H5z" />
  </svg>
);
export const GearIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);
export const ChatIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z" />
  </svg>
);
export const QrIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <rect x="3.5" y="3.5" width="6" height="6" rx="1" />
    <rect x="14.5" y="3.5" width="6" height="6" rx="1" />
    <rect x="3.5" y="14.5" width="6" height="6" rx="1" />
    <path d="M14.5 14.5h2v2h-2zM18.5 18.5h2v2h-2zM14.5 19.5v1M20.5 14.5v1.5M17 17.5h1.5" />
  </svg>
);
export const CopyIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h8" />
  </svg>
);
export const ShareIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
  </svg>
);
export const WifiOffIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2.4-1.7M12 20h.01" />
  </svg>
);
export const CheckIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M4.5 12.5l5 5 10-11" />
  </svg>
);
export const CloseIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);
export const TombIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M6 21V10a6 6 0 0 1 12 0v11zM4 21h16M12 9v6M9.5 11.5h5" />
  </svg>
);
export const BotIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <rect x="5" y="8" width="14" height="11" rx="3" />
    <path d="M12 4v4M9 13h.01M15 13h.01M3 13v3M21 13v3" />
  </svg>
);
export const SoundIcon = ({ size, on = true, ...p }: P & { on?: boolean }) => (
  <svg {...base(size, p)}>
    <path d="M4 9v6h4l5 4V5L8 9z" />
    {on ? <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /> : <path d="M17 9l5 6M22 9l-5 6" />}
  </svg>
);
export const GhostIcon = ({ size, ...p }: P) => (
  <svg {...base(size, p)}>
    <path d="M5 21V11a7 7 0 0 1 14 0v10l-2.5-2-2.3 2-2.2-2-2.2 2-2.3-2z" />
    <path d="M9.5 11h.01M14.5 11h.01" />
  </svg>
);

export function RoleIcon({ role, size = 24, ...p }: P & { role: Role }) {
  switch (role) {
    case 'MAFIA':
      return <DaggerIcon size={size} {...p} />;
    case 'DOCTOR':
      return <ShieldIcon size={size} {...p} />;
    case 'DETECTIVE':
      return <MagnifierIcon size={size} {...p} />;
    case 'VILLAGER':
      return <LanternIcon size={size} {...p} />;
    case 'JESTER':
      return <JesterIcon size={size} {...p} />;
  }
}
