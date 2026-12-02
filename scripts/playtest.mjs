// Headless playtest: one human + 6 bots through the Vite proxy, random actions until GAME_OVER.
import { io } from 'socket.io-client';
const s = io(process.argv[2] ?? 'http://localhost:5173', { transports: ['websocket'] });
const call = (e, ...a) => new Promise((r) => s.emit(e, ...a, r));
let last = '', acted = '';
s.on('game:view', async (v) => {
  const key = `${v.phase}:${v.round}`;
  if (key !== last) {
    last = key;
    console.log(`[${key}] me=${v.me.role ?? '-'} alive=${v.me.alive} visibleRoles=${v.players.filter((p) => p.role !== 'HIDDEN').length}/${v.players.length}`,
      v.nightResult && v.phase === 'NIGHT_RESULTS' ? JSON.stringify(v.nightResult) : '', v.voteResult && v.phase === 'VOTE_RESULTS' ? `elim=${v.voteResult.eliminatedId}` : '');
  }
  if (v.phase === 'GAME_OVER') { console.log('WINNER', v.winner, 'rounds', v.history.length); process.exit(0); }
  if (acted === key + v.actionKind) return;
  const others = v.players.filter((p) => p.alive && p.id !== v.me.id);
  const rnd = (a) => a[Math.floor(Math.random() * a.length)];
  const mark = key + v.actionKind;
  if (v.actionKind === 'VOTE' && v.me.id in v.votes) return;
  if (!['READY','KILL','SAVE','INVESTIGATE','VOTE'].includes(v.actionKind)) return;
  acted = mark; // set before awaiting so a second view can't double-send
  let r;
  if (v.actionKind === 'READY') r = await call(v.phase === 'ROLE_REVEAL' ? 'role:ready' : 'day:ready');
  else if (v.actionKind === 'KILL') r = await call('night:target', { targetId: rnd(others.filter((p) => p.role !== 'MAFIA')).id });
  else if (v.actionKind === 'SAVE' || v.actionKind === 'INVESTIGATE') r = await call('night:target', { targetId: rnd(others).id });
  else r = await call('vote:cast', { targetId: rnd(others).id });
  if (!r.ok) console.log('  rejected:', r.error);
});
const c = await call('room:create', { name: 'Tester', dev: true });
console.log('room', c.data.code);
await call('room:settings', { discussionSeconds: 20, votingSeconds: 15, nightSeconds: 15 });
for (let i = 0; i < 6; i++) await call('dev:addBot');
console.log('start', (await call('game:start')).ok);
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 240000);
