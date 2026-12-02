// Keyed sliding-window rate limiting. Keys are seats ("ABCD:p3"), IPs or
// socket ids, so a player can't dodge a limit by reconnecting.

export class RateLimiter {
  private hits = new Map<string, number[]>();
  private lastPrune = 0;

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Record a hit for `key`; false if it is over the limit (the hit is not counted). */
  allow(key: string): boolean {
    const now = this.now();
    if (now - this.lastPrune >= this.windowMs) this.prune(now);
    const stamps = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (stamps.length >= this.limit) {
      this.hits.set(key, stamps);
      return false;
    }
    stamps.push(now);
    this.hits.set(key, stamps);
    return true;
  }

  /** Number of keys currently tracked (for tests). */
  get size(): number {
    return this.hits.size;
  }

  /** Drop keys with no hits inside the window so the map can't grow forever. */
  prune(now = this.now()): void {
    this.lastPrune = now;
    for (const [key, stamps] of this.hits) {
      if (!stamps.length || now - stamps[stamps.length - 1] >= this.windowMs) this.hits.delete(key);
    }
  }
}

/**
 * Best-effort client IP. Behind a reverse proxy (Render, Railway, nginx) every
 * socket shares the proxy's address, so set TRUST_PROXY=true there to read the
 * client from X-Forwarded-For instead. Never trust that header otherwise: it is
 * client-controlled.
 */
export function clientIp(
  handshake: { address: string; headers: Record<string, string | string[] | undefined> },
  trustProxy = process.env.TRUST_PROXY === 'true',
): string {
  if (trustProxy) {
    const raw = handshake.headers['x-forwarded-for'];
    const first = (Array.isArray(raw) ? raw[0] : raw)?.split(',')[0]?.trim();
    if (first) return first;
  }
  return handshake.address || 'unknown';
}
