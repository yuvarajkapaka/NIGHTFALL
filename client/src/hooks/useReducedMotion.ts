import { useEffect, useState } from 'react';
import { usePrefs } from '../store/usePrefs';

const query = () => window.matchMedia?.('(prefers-reduced-motion: reduce)');

/** True when the user (OS setting or in-app toggle) wants reduced motion. */
export function useReducedMotion(): boolean {
  const motion = usePrefs((s) => s.motion);
  const [system, setSystem] = useState(() => !!query()?.matches);
  useEffect(() => {
    const q = query();
    if (!q) return;
    const onChange = () => setSystem(q.matches);
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, []);
  return motion === 'reduced' || (motion === 'system' && system);
}

/** Non-hook version for imperative code (GSAP timelines, particles). */
export function prefersReducedMotion(): boolean {
  const motion = usePrefs.getState().motion;
  return motion === 'reduced' || (motion === 'system' && !!query()?.matches);
}
