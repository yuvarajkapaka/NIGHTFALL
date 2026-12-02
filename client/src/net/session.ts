// The seat token lives in localStorage so a refresh or dropped
// connection can reclaim the same seat, role and view.
const KEY = 'nightfall:session';

export interface Session {
  code: string;
  token: string;
  playerId: string;
}

export function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function saveSession(s: Session) {
  localStorage.setItem(KEY, JSON.stringify(s));
}

export function clearSession() {
  localStorage.removeItem(KEY);
}

export const isDevMode = () => new URLSearchParams(location.search).get('dev') === '1';

export const roomFromUrl = () => new URLSearchParams(location.search).get('room')?.toUpperCase() ?? '';

/** Keep ?room=CODE in the URL so it can be shared or refreshed. */
export function setRoomInUrl(code: string | null) {
  const url = new URL(location.href);
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  history.replaceState(null, '', url);
}
