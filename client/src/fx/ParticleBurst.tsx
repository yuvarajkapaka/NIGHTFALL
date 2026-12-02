// Lightweight canvas particle burst (role reveal, game over embers, confetti).
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { prefersReducedMotion } from '../hooks/useReducedMotion';

export interface BurstOptions {
  colors: string[];
  count?: number;
  /** Origin in 0..1 of the canvas. */
  x?: number;
  y?: number;
  speed?: number;
  gravity?: number;
  shape?: 'spark' | 'confetti' | 'ember';
  life?: number;
}

export interface ParticleHandle {
  burst: (o: BurstOptions) => void;
}

interface P {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  rot: number;
  vr: number;
  shape: BurstOptions['shape'];
  g: number;
}

export const ParticleBurst = forwardRef<ParticleHandle, { className?: string }>(function ParticleBurst({ className = '' }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const particles = useRef<P[]>([]);
  const raf = useRef(0);

  const loop = () => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    if (c.width !== c.clientWidth * dpr) {
      c.width = c.clientWidth * dpr;
      c.height = c.clientHeight * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, c.clientWidth, c.clientHeight);
    const ps = particles.current;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.life++;
      p.vy += p.g;
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      const t = 1 - p.life / p.max;
      if (t <= 0) {
        ps.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = Math.min(1, t * 1.6);
      ctx.fillStyle = p.color;
      if (p.shape === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else {
        ctx.shadowBlur = p.shape === 'ember' ? 12 : 8;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (p.shape === 'ember' ? t : 1), 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;
    raf.current = ps.length ? requestAnimationFrame(loop) : 0;
  };

  useImperativeHandle(ref, () => ({
    burst(o) {
      if (prefersReducedMotion()) return;
      const c = canvas.current;
      if (!c) return;
      const w = c.clientWidth;
      const h = c.clientHeight;
      const count = o.count ?? 80;
      const speed = o.speed ?? 7;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.9);
        particles.current.push({
          x: (o.x ?? 0.5) * w,
          y: (o.y ?? 0.5) * h,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - (o.shape === 'confetti' ? speed * 0.6 : 0),
          life: 0,
          max: (o.life ?? 70) * (0.6 + Math.random() * 0.6),
          size: o.shape === 'confetti' ? 6 + Math.random() * 6 : 1.5 + Math.random() * 2.5,
          color: o.colors[i % o.colors.length],
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 0.3,
          shape: o.shape ?? 'spark',
          g: o.gravity ?? (o.shape === 'confetti' ? 0.18 : o.shape === 'ember' ? -0.04 : 0.05),
        });
      }
      if (!raf.current) raf.current = requestAnimationFrame(loop);
    },
  }));

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  return <canvas ref={canvas} className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} aria-hidden />;
});
