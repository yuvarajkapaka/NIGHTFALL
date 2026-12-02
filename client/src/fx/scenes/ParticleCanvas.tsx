// One canvas, one rAF loop, for every scene's small moving things: twinkling
// stars, floating dust, rain, fireflies and rising embers. Each kind fades in
// and out smoothly when the scene or time of day changes its target mix.
import { useEffect, useRef } from 'react';

export type ParticleKind = 'stars' | 'dust' | 'rain' | 'fireflies' | 'embers';
export type ParticleMix = Partial<Record<ParticleKind, number>>;

const KINDS: ParticleKind[] = ['stars', 'dust', 'rain', 'fireflies', 'embers'];

interface P {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  drift: number;
}

/** Pre-rendered soft glow, so glowing particles are a cheap drawImage. */
const spriteCache = new Map<string, HTMLCanvasElement>();
function glowSprite(rgb: string): HTMLCanvasElement {
  let c = spriteCache.get(rgb);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgb(${rgb} / 1)`);
  grad.addColorStop(0.18, `rgb(${rgb} / 0.85)`);
  grad.addColorStop(0.45, `rgb(${rgb} / 0.25)`);
  grad.addColorStop(1, `rgb(${rgb} / 0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  spriteCache.set(rgb, c);
  return c;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function ParticleCanvas({ mix, reduced, starTop = 0.75 }: { mix: ParticleMix; reduced: boolean; starTop?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef(mix);
  target.current = mix;

  useEffect(() => {
    const c = ref.current!;
    const ctx = c.getContext('2d')!;
    let w = 0;
    let h = 0;
    let raf = 0;
    let last = 0;
    const alpha = Object.fromEntries(KINDS.map((k) => [k, target.current[k] ?? 0])) as Record<ParticleKind, number>;
    const pools = Object.fromEntries(KINDS.map((k) => [k, [] as P[]])) as Record<ParticleKind, P[]>;
    const firefly = glowSprite('216 255 122');
    const ember = glowSprite('255 106 61');

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = c.clientWidth;
      h = c.clientHeight;
      c.width = w * dpr;
      c.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const area = (w * h) / 9000;
      const make = (n: number, f: () => P) => Array.from({ length: Math.round(n) }, f);
      pools.stars = make(Math.min(220, area * 1.4), () => ({ x: rand(0, w), y: rand(0, h * starTop), r: rand(0.2, 1.5), phase: rand(0, 6.3), speed: rand(0.4, 2), drift: 0 }));
      pools.dust = make(Math.min(70, area * 0.5), () => ({ x: rand(0, w), y: rand(0, h), r: rand(0.6, 2.6), phase: rand(0, 6.3), speed: rand(0.1, 0.45), drift: rand(-0.12, 0.12) }));
      pools.rain = make(Math.min(170, area * 1.1), () => ({ x: rand(0, w + 80), y: rand(-h, h), r: rand(10, 24), phase: 0, speed: rand(11, 18), drift: 0 }));
      pools.fireflies = make(Math.min(36, Math.max(14, area * 0.22)), () => ({ x: rand(0, w), y: rand(h * 0.35, h * 0.95), r: rand(0.7, 1.3), phase: rand(0, 6.3), speed: rand(0.5, 1.4), drift: rand(-0.15, 0.15) }));
      pools.embers = make(Math.min(40, Math.max(14, area * 0.25)), () => ({ x: rand(0, w), y: rand(0, h), r: rand(0.5, 1.4), phase: rand(0, 6.3), speed: rand(0.3, 1), drift: 0 }));
    };

    const WIND = -0.18; // rain slants down-left

    const draw = (t: number) => {
      const dt = last ? Math.min(3, (t - last) / 16.67) : 1;
      last = t;
      const s = t / 1000;
      const move = !reduced;
      ctx.clearRect(0, 0, w, h);

      for (const k of KINDS) alpha[k] += ((target.current[k] ?? 0) - alpha[k]) * Math.min(1, 0.03 * dt);

      if (alpha.stars > 0.01) {
        ctx.fillStyle = '#fff8e7';
        for (const p of pools.stars) {
          ctx.globalAlpha = alpha.stars * (reduced ? 0.8 : 0.55 + 0.45 * Math.sin(s * p.speed + p.phase));
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (alpha.dust > 0.01) {
        ctx.fillStyle = '#fff3d6';
        for (const p of pools.dust) {
          if (move) {
            p.y -= p.speed * dt;
            p.x += (p.drift + Math.sin(s * 0.6 + p.phase) * 0.15) * dt;
            if (p.y < -10) p.y = h + 10;
            if (p.x < -10) p.x = w + 10;
            if (p.x > w + 10) p.x = -10;
          }
          ctx.globalAlpha = alpha.dust * (0.25 + 0.35 * Math.sin(s + p.phase) ** 2);
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (alpha.rain > 0.01) {
        ctx.globalAlpha = alpha.rain * 0.32;
        ctx.strokeStyle = 'rgb(200 215 235)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (const p of pools.rain) {
          if (move) {
            p.y += p.speed * dt;
            p.x += WIND * p.speed * dt;
            if (p.y > h + 30 || p.x < -30) {
              p.y = rand(-60, -10);
              p.x = rand(0, w + 80);
            }
          }
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - WIND * p.r, p.y - p.r);
        }
        ctx.stroke();
      }

      if (alpha.fireflies > 0.01) {
        for (const p of pools.fireflies) {
          if (move) {
            p.x += (Math.sin(s * 0.5 * p.speed + p.phase) * 0.4 + p.drift) * dt;
            p.y += Math.cos(s * 0.4 * p.speed + p.phase * 1.3) * 0.3 * dt;
            if (p.x < -20) p.x = w + 20;
            if (p.x > w + 20) p.x = -20;
            if (p.y < h * 0.25) p.y = h * 0.25;
            if (p.y > h + 10) p.y = h * 0.6;
          }
          const pulse = reduced ? 0.6 : Math.max(0, Math.sin(s * p.speed * 1.4 + p.phase)) ** 2;
          const R = 11 * p.r;
          ctx.globalAlpha = alpha.fireflies * (0.08 + 0.92 * pulse);
          ctx.drawImage(firefly, p.x - R, p.y - R, R * 2, R * 2);
        }
      }

      if (alpha.embers > 0.01) {
        for (const p of pools.embers) {
          if (move) {
            p.y -= p.speed * dt;
            p.x += Math.sin(s * 0.8 + p.phase) * 0.35 * dt;
            if (p.y < -20) {
              p.y = h + 20;
              p.x = rand(0, w);
            }
          }
          const R = 7 * p.r;
          ctx.globalAlpha = alpha.embers * (0.35 + 0.5 * Math.sin(s * 3 * p.speed + p.phase) ** 2) * Math.min(1, p.y / (h * 0.5));
          ctx.drawImage(ember, p.x - R, p.y - R, R * 2, R * 2);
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
      last = 0;
      if (!document.hidden) raf = requestAnimationFrame(draw);
    };
    document.addEventListener('visibilitychange', vis);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', vis);
    };
  }, [reduced, starTop]);

  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}
