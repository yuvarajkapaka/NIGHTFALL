import { useEffect } from 'react';

type Sentinel = { released: boolean; release: () => Promise<void>; addEventListener: (t: 'release', cb: () => void) => void };
type WakeLockNav = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<Sentinel> } };

/**
 * Keep the screen awake while `active` (i.e. while in a room), so phones lying on
 * the table don't lock mid-game and drop the socket. Browsers release the lock
 * whenever the tab is hidden, so it is re-acquired when the tab becomes visible.
 * Silently does nothing where the Screen Wake Lock API is unsupported.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const nav = navigator as WakeLockNav;
    if (!active || !nav.wakeLock) return;
    let sentinel: Sentinel | null = null;
    let cancelled = false;

    const acquire = async () => {
      if (cancelled || document.visibilityState !== 'visible' || (sentinel && !sentinel.released)) return;
      try {
        const s = await nav.wakeLock!.request('screen');
        if (cancelled) void s.release();
        else sentinel = s;
      } catch {
        /* denied (battery saver, no user gesture yet, iframe policy): ignore */
      }
    };
    const onVisible = () => void acquire();

    void acquire();
    document.addEventListener('visibilitychange', onVisible);
    // Some browsers refuse the lock before the first user gesture; retry on the next tap.
    document.addEventListener('pointerdown', onVisible, { passive: true });
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      document.removeEventListener('pointerdown', onVisible);
      if (sentinel && !sentinel.released) void sentinel.release();
    };
  }, [active]);
}
