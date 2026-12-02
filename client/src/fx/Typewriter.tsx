import { useEffect, useState } from 'react';
import { useReducedMotion } from '../hooks/useReducedMotion';

/** Types text in character by character. */
export function Typewriter({ text, speed = 70, delay = 0, className = '', caret = true }: { text: string; speed?: number; delay?: number; className?: string; caret?: boolean }) {
  const reduced = useReducedMotion();
  const [n, setN] = useState(reduced ? text.length : 0);
  useEffect(() => {
    if (reduced) return setN(text.length);
    setN(0);
    let i = 0;
    let id: ReturnType<typeof setInterval>;
    const start = setTimeout(() => {
      id = setInterval(() => {
        i++;
        setN(i);
        if (i >= text.length) clearInterval(id);
      }, speed);
    }, delay);
    return () => {
      clearTimeout(start);
      clearInterval(id);
    };
  }, [text, speed, delay, reduced]);
  return (
    <span className={className} aria-label={text}>
      <span aria-hidden>{text.slice(0, n)}</span>
      {caret && n < text.length && (
        <span aria-hidden className="ml-0.5 inline-block w-[0.08em] animate-pulse bg-current">
          &nbsp;
        </span>
      )}
    </span>
  );
}
