/** Deterministic, colorful avatar style from a player id. */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface AvatarStyle {
  from: string;
  to: string;
  pattern: number;
  initials: string;
}

export function avatarStyle(id: string, name: string): AvatarStyle {
  const h = hash(id);
  const hue = h % 360;
  const hue2 = (hue + 35 + ((h >> 9) % 50)) % 360;
  const letters = name
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials =
    letters.length >= 2 ? letters[0][0] + letters[1][0] : (letters[0] ?? '?').slice(0, 2);
  return {
    from: `hsl(${hue} 70% 58%)`,
    to: `hsl(${hue2} 75% 38%)`,
    pattern: (h >> 4) % 4,
    initials: initials.toUpperCase(),
  };
}
