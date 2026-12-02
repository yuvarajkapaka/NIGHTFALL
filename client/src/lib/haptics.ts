import { usePrefs } from '../store/usePrefs';

/** Subtle haptic feedback on supporting mobile devices. */
export function haptic(pattern: number | number[] = 12) {
  if (!usePrefs.getState().haptics) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* unsupported */
  }
}
