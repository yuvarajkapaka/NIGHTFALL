// GSAP timelines for the big cinematic moments, layered above the screens:
//   • Nightfall: vignette closes from the edges inward, "Night N" rises and drifts away.
//   • Sunrise:  warm light sweeps up from the horizon, "Day N" fades in.
//   • Game over: full-screen color takeover bursting from the center.
// Only plays on live transitions (not when rejoining mid-phase).
import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import type { Phase } from '@nightfall/shared';
import { prefersReducedMotion } from '../hooks/useReducedMotion';
import { useGame } from '../store/useGame';
import { play } from './sound';

const WINNER_FLASH = { MAFIA: '#D62839', VILLAGE: '#E9C46A', JESTER: '#9D4EDD' } as const;

export function Cinematics({ phase, round }: { phase: Phase | null; round: number }) {
  const root = useRef<HTMLDivElement>(null);
  const vignette = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const sub = useRef<HTMLParagraphElement>(null);
  const prev = useRef<Phase | null>(null);
  const tl = useRef<gsap.core.Timeline | null>(null);

  useEffect(() => {
    const from = prev.current;
    prev.current = phase;
    if (!from || !phase || from === phase) return;

    tl.current?.kill();
    const reduced = prefersReducedMotion();
    const t = gsap.timeline({ defaults: { ease: 'power2.out' } });
    tl.current = t;
    gsap.set([vignette.current, glow.current, flash.current, title.current, sub.current], { clearProps: 'opacity,visibility,transform,filter' });
    gsap.set(root.current, { autoAlpha: 1 });

    const showTitle = (text: string, subtitle: string, color: string, at: number | string, hold = 0.9) => {
      title.current!.textContent = text;
      sub.current!.textContent = subtitle;
      gsap.set([title.current, sub.current], { color });
      if (reduced) {
        t.fromTo([title.current, sub.current], { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, at).to([title.current, sub.current], { autoAlpha: 0, duration: 0.4 }, `+=${hold}`);
        return;
      }
      t.fromTo(title.current, { autoAlpha: 0, y: 40, scale: 0.92, filter: 'blur(14px)', letterSpacing: '0.5em' }, { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)', letterSpacing: '0.18em', duration: 1.1, ease: 'expo.out' }, at)
        .fromTo(sub.current, { autoAlpha: 0, y: 12 }, { autoAlpha: 0.8, y: 0, duration: 0.8 }, '<0.3')
        .to([title.current, sub.current], { autoAlpha: 0, y: -50, filter: 'blur(10px)', duration: 1.2, ease: 'power2.in' }, `+=${hold}`);
    };

    if (phase === 'NIGHT' && (from === 'ROLE_REVEAL' || from === 'VOTE_RESULTS')) {
      // ── Nightfall ──
      play('whoosh');
      play('gong', 0.6);
      if (!reduced) {
        t.fromTo(vignette.current, { '--r': '150%', autoAlpha: 1 }, { '--r': '0%', duration: 1.3, ease: 'power3.in' });
        t.to(vignette.current, { '--r': '160%', duration: 1.6, ease: 'power2.out' }, '+=0.7');
      }
      showTitle(`Night ${round}`, round === 1 ? 'The village falls asleep…' : 'Darkness returns…', '#E9D8A6', reduced ? 0 : 1.0);
    } else if (phase === 'NIGHT_RESULTS' && from === 'NIGHT') {
      // ── Sunrise ──
      play('shimmer', 0.8);
      if (!reduced) {
        t.fromTo(glow.current, { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1.6, ease: 'power2.out' }).to(glow.current, { autoAlpha: 0, duration: 1.4 }, '+=0.4');
      }
      showTitle(`Day ${round}`, 'The sun rises over the village', '#fff4e0', reduced ? 0 : 0.5, 0.6);
    } else if (phase === 'GAME_OVER') {
      // ── Victory takeover ──
      const w = useGame.getState().view?.winner ?? 'VILLAGE';
      gsap.set(flash.current, { background: WINNER_FLASH[w] });
      if (!reduced) {
        t.fromTo(flash.current, { clipPath: 'circle(0% at 50% 50%)', autoAlpha: 1 }, { clipPath: 'circle(150% at 50% 50%)', duration: 0.9, ease: 'power3.in' }).to(flash.current, { autoAlpha: 0, duration: 1.2 }, '+=0.25');
      }
    } else {
      gsap.set(root.current, { autoAlpha: 0 });
      return;
    }
    t.set(root.current, { autoAlpha: 0 });
  }, [phase, round]);

  useEffect(() => () => void tl.current?.kill(), []);

  return (
    <div ref={root} className="pointer-events-none fixed inset-0 z-40 invisible" aria-hidden>
      <div
        ref={vignette}
        className="invisible absolute inset-0"
        style={{ ['--r' as string]: '150%', background: 'radial-gradient(circle at 50% 45%, transparent calc(var(--r) * 0.55), #020205 var(--r))' }}
      />
      <div ref={glow} className="invisible absolute inset-0" style={{ background: 'radial-gradient(120% 70% at 50% 100%, rgb(255 210 140 / 0.85), rgb(244 162 97 / 0.45) 40%, transparent 75%)' }} />
      <div ref={flash} className="invisible absolute inset-0" />
      <div className="absolute inset-0 grid place-items-center">
        <div className="text-center">
          <h2 ref={title} className="invisible font-display text-[clamp(3rem,14vw,7rem)] font-extrabold" style={{ textShadow: '0 0 40px rgb(233 216 166 / 0.45), 0 4px 30px rgb(0 0 0 / 0.9)' }} />
          <p ref={sub} className="invisible mt-2 font-display text-sm tracking-[0.35em] uppercase" />
        </div>
      </div>
    </div>
  );
}
