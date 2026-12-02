import type { AddressInfo } from 'node:net';
import { io as connect, type Socket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Ack, ClientToServerEvents, JoinOk, PlayerView, ServerToClientEvents } from '@nightfall/shared';
import { createApp } from '../app';

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

let url = '';
const server = createApp({ allowDev: true });
const clients: Client[] = [];

beforeAll(async () => {
  await new Promise<void>((r) => server.http.listen(0, r));
  url = `http://localhost:${(server.http.address() as AddressInfo).port}`;
});
afterAll(() => {
  clients.forEach((c) => c.disconnect());
  server.rooms.dispose();
  server.io.close();
});

function client(): Promise<{ s: Client; views: PlayerView[] }> {
  const s: Client = connect(url, { transports: ['websocket'], forceNew: true });
  clients.push(s);
  const views: PlayerView[] = [];
  s.on('game:view', (v) => views.push(v));
  return new Promise((r) => s.on('connect', () => r({ s, views })));
}

const emit = <T>(s: Client, event: any, payload?: unknown) =>
  new Promise<Ack<T>>((r) => (payload === undefined ? (s.emit as any)(event, r) : (s.emit as any)(event, payload, r)));

const waitFor = async (pred: () => boolean, ms = 2000) => {
  const start = Date.now();
  while (!pred()) {
    if (Date.now() - start > ms) throw new Error('timeout');
    await new Promise((r) => setTimeout(r, 20));
  }
};
const last = (views: PlayerView[]) => views[views.length - 1];

describe('socket server', () => {
  it('runs a room end-to-end with filtered views and reconnection', async () => {
    const host = await client();
    const created = await emit<JoinOk>(host.s, 'room:create', { name: 'Host' });
    expect(created.ok).toBe(true);
    const { code } = (created as { data: JoinOk }).data;
    expect(code).toMatch(/^[A-HJKMNP-Z]{4}$/);

    const others = await Promise.all([1, 2, 3, 4].map(() => client()));
    const seats: JoinOk[] = [];
    for (const [i, c] of others.entries()) {
      const r = await emit<JoinOk>(c.s, 'room:join', { code: code.toLowerCase(), name: `P${i}` });
      expect(r.ok).toBe(true);
      seats.push((r as { data: JoinOk }).data);
    }
    await waitFor(() => last(host.views)?.players.length === 5);

    // Non-host can't start; host can.
    expect((await emit(others[0].s, 'game:start')).ok).toBe(false);
    expect((await emit(host.s, 'game:start')).ok).toBe(true);
    await waitFor(() => [host, ...others].every((c) => last(c.views)?.phase === 'ROLE_REVEAL'));

    // Each client sees its own role; villagers see nobody else's.
    for (const c of [host, ...others]) {
      const v = last(c.views);
      expect(v.me.role).not.toBeNull();
      const visible = v.players.filter((p) => p.role !== 'HIDDEN');
      expect(visible.length).toBe(1); // 5 players → 1 mafia, so nobody has a teammate
      expect(JSON.stringify(v)).not.toContain(seats[0].token);
    }

    // Phase-invalid action is rejected.
    expect((await emit(others[1].s, 'vote:cast', { targetId: seats[2].playerId })).ok).toBe(false);

    // Reconnect: drop P0, others see them as disconnected, then rejoin with the token.
    const roleBefore = last(others[0].views).me.role;
    others[0].s.disconnect();
    await waitFor(() => last(host.views).players.find((p) => p.id === seats[0].playerId)?.connected === false);
    const again = await client();
    const re = await emit<JoinOk>(again.s, 'room:rejoin', { code, token: seats[0].token });
    expect(re.ok).toBe(true);
    await waitFor(() => again.views.length > 0);
    expect(last(again.views).me.role).toBe(roleBefore);
    await waitFor(() => last(host.views).players.find((p) => p.id === seats[0].playerId)?.connected === true);

    // A bad token can't take a seat.
    const thief = await client();
    expect((await emit(thief.s, 'room:rejoin', { code, token: 'nope' })).ok).toBe(false);
  });

  it('only allows bots in dev rooms', async () => {
    const a = await client();
    await emit(a.s, 'room:create', { name: 'NoDev' });
    expect((await emit(a.s, 'dev:addBot')).ok).toBe(false);

    const b = await client();
    await emit(b.s, 'room:create', { name: 'Dev', dev: true });
    for (let i = 0; i < 4; i++) expect((await emit(b.s, 'dev:addBot')).ok).toBe(true);
    await waitFor(() => last(b.views)?.players.length === 5);
    expect(last(b.views).players.filter((p) => p.isBot)).toHaveLength(4);
  });
});
