import { describe, expect, it } from 'vitest';
import { RateLimiter, clientIp } from './rateLimit';

describe('RateLimiter', () => {
  it('allows up to the limit per window, then refuses', () => {
    let now = 0;
    const rl = new RateLimiter(3, 1000, () => now);
    expect([rl.allow('a'), rl.allow('a'), rl.allow('a'), rl.allow('a')]).toEqual([true, true, true, false]);
    now = 999;
    expect(rl.allow('a')).toBe(false);
    now = 1000; // the first hits have slid out of the window
    expect(rl.allow('a')).toBe(true);
  });

  it('keeps keys independent', () => {
    const rl = new RateLimiter(1, 1000, () => 0);
    expect(rl.allow('seat:ABCD:p1')).toBe(true);
    expect(rl.allow('seat:ABCD:p1')).toBe(false);
    expect(rl.allow('seat:ABCD:p2')).toBe(true);
  });

  it('refused hits do not extend the lockout', () => {
    let now = 0;
    const rl = new RateLimiter(1, 1000, () => now);
    rl.allow('k');
    for (now = 100; now < 1000; now += 100) expect(rl.allow('k')).toBe(false);
    now = 1000;
    expect(rl.allow('k')).toBe(true);
  });

  it('prunes idle keys so memory stays bounded', () => {
    let now = 0;
    const rl = new RateLimiter(5, 1000, () => now);
    for (let i = 0; i < 100; i++) rl.allow(`sock:${i}`);
    expect(rl.size).toBe(100);
    now = 5000;
    rl.allow('fresh');
    expect(rl.size).toBe(1);
  });
});

describe('clientIp', () => {
  const hs = (xff?: string) => ({ address: '10.0.0.1', headers: xff ? { 'x-forwarded-for': xff } : {} });

  it('ignores X-Forwarded-For unless the proxy is trusted', () => {
    expect(clientIp(hs('1.2.3.4'), false)).toBe('10.0.0.1');
  });

  it('uses the first X-Forwarded-For hop behind a trusted proxy', () => {
    expect(clientIp(hs('1.2.3.4, 10.0.0.9'), true)).toBe('1.2.3.4');
    expect(clientIp(hs(), true)).toBe('10.0.0.1');
  });
});
