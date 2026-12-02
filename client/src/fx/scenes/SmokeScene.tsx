// Abstract: no scenery, just slow-swirling coloured smoke. Crimson and violet
// at night with rising embers; warm gold and peach by day with floating dust.
// Soft radial gradients (no CSS blur filters), so it stays light on phones.
import type { CSSProperties } from 'react';
import { type SceneProps } from './shared';
import { ParticleCanvas } from './ParticleCanvas';

interface Blob {
  color: string;
  size: string;
  left: string;
  top: string;
  anim: 'a' | 'b' | 'c';
  dur: number;
}

const NIGHT: Blob[] = [
  { color: 'rgb(214 40 57 / 0.55)', size: '95vmax', left: '-35%', top: '-20%', anim: 'a', dur: 58 },
  { color: 'rgb(91 42 140 / 0.6)', size: '90vmax', left: '25%', top: '20%', anim: 'b', dur: 72 },
  { color: 'rgb(30 45 120 / 0.5)', size: '80vmax', left: '-20%', top: '45%', anim: 'c', dur: 64 },
  { color: 'rgb(122 16 32 / 0.6)', size: '70vmax', left: '40%', top: '-30%', anim: 'c', dur: 80 },
  { color: 'rgb(157 78 221 / 0.25)', size: '60vmax', left: '10%', top: '60%', anim: 'a', dur: 90 },
];

const DAY: Blob[] = [
  { color: 'rgb(255 205 130 / 0.7)', size: '95vmax', left: '-35%', top: '-20%', anim: 'a', dur: 60 },
  { color: 'rgb(255 150 110 / 0.5)', size: '85vmax', left: '30%', top: '25%', anim: 'b', dur: 75 },
  { color: 'rgb(242 143 160 / 0.4)', size: '75vmax', left: '-20%', top: '50%', anim: 'c', dur: 66 },
  { color: 'rgb(255 236 190 / 0.7)', size: '70vmax', left: '35%', top: '-30%', anim: 'c', dur: 82 },
];

function Smoke({ blobs, visible, blend }: { blobs: Blob[]; visible: boolean; blend: CSSProperties['mixBlendMode'] }) {
  return (
    <div className="absolute inset-0 transition-opacity duration-[2000ms]" style={{ opacity: visible ? 1 : 0 }}>
      {blobs.map((b, i) => (
        <div
          key={i}
          className="nf-smoke absolute rounded-full"
          style={{
            width: b.size,
            height: b.size,
            left: b.left,
            top: b.top,
            mixBlendMode: blend,
            background: `radial-gradient(closest-side, ${b.color}, transparent)`,
            animationName: `nf-smoke-${b.anim}`,
            animationDuration: `${b.dur}s`,
            animationDelay: `${-i * 9}s`,
          }}
        />
      ))}
    </div>
  );
}

export function SmokeScene({ time, reduced }: SceneProps) {
  const night = time !== 'day';
  return (
    <>
      <Smoke blobs={NIGHT} visible={night} blend="screen" />
      <Smoke blobs={DAY} visible={!night} blend="multiply" />
      <ParticleCanvas reduced={reduced} mix={{ embers: time === 'night' ? 1 : time === 'end' ? 0.5 : 0, dust: night ? 0 : 0.9 }} />
    </>
  );
}
