import { useEffect, useState } from 'react';
import { serverNow } from '../store/useGame';

/** Seconds (float) remaining until `endsAt` on the server clock. Display only. */
export function useCountdown(endsAt: number | null, intervalMs = 100): number {
  const calc = () => (endsAt === null ? 0 : Math.max(0, (endsAt - serverNow()) / 1000));
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    setLeft(calc());
    if (endsAt === null) return;
    const id = setInterval(() => setLeft(calc()), intervalMs);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt, intervalMs]);
  return left;
}
