# 🌙 NIGHTFALL

**A real-time multiplayer Mafia / Werewolf game for friends, played on their phones.**
Noir village at midnight: cinematic transitions, tactile interactions, atmospheric sound, and a server that never trusts the client.

> Create a room → share the 4-letter code → 5–12 friends join from their phones → the night falls.

---

## Features

- **Real-time rooms** with 4-letter codes (no ambiguous `O/0/I/1/L`), share links, the Web Share API and a **scan-to-join QR code**
- **Rich link previews**: invite links unfurl in WhatsApp, iMessage and Discord with a title card (`npm run og` regenerates it)
- **Last words**: the vote leader goes on trial for 20 seconds; only they may speak, and everyone can still change their vote before the verdict
- **Server-authoritative game engine**: a pure, fully tested finite state machine
- **Anti-cheat filtered views**: each player receives *only* what they are allowed to know
- **Reconnection**: refresh or lose signal and you're back in your seat, role and phase intact
- **Role-specific night screens**: Mafia see each other's picks live, the Doctor's shield, the Detective's magnifying-glass sweep and stamp
- **Ghost mode**: the dead see every role and whisper to each other, but can't talk to the living
- **Cinematics**: GSAP nightfall/sunrise timelines, 3D card flips, particle bursts, tombstones, spotlight verdicts
- **Five backgrounds**, picked per player in Settings, each with a night and a day look:
  - **Noir city** (default): rain, neon and a flickering street lamp
  - **Village**: stars, moon, rooftops
  - **Pine forest**: fireflies and mist
  - **Gothic**: a blood moon, bats and a clock tower
  - **Smoke**: abstract drifting colour

  Add `?bg=village|forest|gothic|smoke` to a link to open with one, and `&time=day` to preview its daytime look on the landing page.
- **Original procedural audio**: every sound is synthesized by a script, with no licensed assets
- **Accessible**: reduced-motion mode, focus states, ARIA labels, screen-reader phase announcements, 44px+ tap targets
- **Dev mode** (`?dev=1`): add bots and play a whole game alone in one browser

## Quick start

```bash
npm install
npm run dev          # server on :3001, client on :5173 (proxied)
```

Open **http://localhost:5173/?dev=1**, create a room, tap **Add bot** four times, and start.

To play with real friends on the same Wi-Fi, open `http://<your-computer-ip>:5173` on each phone.

| Command | What it does |
|---|---|
| `npm run dev` | Server (tsx watch) + client (Vite) together |
| `npm test` | Engine unit tests, socket integration test, 300-game fuzz simulation |
| `npm run typecheck` | `tsc --noEmit` across shared, server, client |
| `npm run build` | Production build: client → `client/dist`, server → `server/dist/index.js` |
| `npm start` | Run the production server (serves the client too) |
| `npm run playtest` | Headless bot game against a running server (`node scripts/playtest.mjs <url>`) |
| `npm run sounds` | Re-synthesize all sound effects into `client/public/sounds` |
| `npm run og` | Re-render the link-preview card `client/public/og.jpg` (needs Chrome) |

## Rules

| Players | Mafia | Doctor | Detective | Jester | Villagers |
|---|---|---|---|---|---|
| 5–6 | 1 | 1 | 1 | – | rest |
| 7–9 | 2 | 1 | 1 | – | rest |
| 10–12 | 3 | 1 | 1 | 1 | rest |

- **Night**: the Mafia pick a victim (majority of their picks; ties broken at random). The Doctor protects one player (never the same one two nights running). The Detective privately learns whether one player is Mafia.
- **Day**: the death is announced (or "the Doctor saved someone", with no name). Discussion, then voting: most votes is eliminated and their role revealed; a tie (or "skip" leading) eliminates no one.
- **Last words** (host can turn it off): if voting has a clear leader, they go on trial for 20s. Only the accused speaks to the living, and they can rest their case early. Votes stay open, and the final tally decides.
- **Win**: the village wins when all Mafia are dead; the Mafia win at parity (Mafia ≥ everyone else). The **Jester** wins alone if voted out.
- The win check runs after both night and day, so a night kill can end the game. If a player leaves mid-game, they "flee the village": they die, their role is revealed, and the win check runs.

---

## Architecture

```
/shared   TypeScript types + socket event contract (imported by both sides)
/server   Express + Socket.io; pure game engine in server/src/engine
/client   React + Vite + Tailwind v4 + Framer Motion + GSAP + Howler
/scripts  sound synthesizer, headless playtest
```

### Data flow

```mermaid
sequenceDiagram
    participant C as Client (phone)
    participant H as Socket handlers
    participant R as RoomManager
    participant E as Engine (pure)
    participant S as RoomStore

    C->>H: vote:cast { targetId }  (an intent, never state)
    H->>H: validate payload shape, rate-limit (per seat)
    H->>R: intent(socket, {type:'VOTE', targetId})
    R->>S: get(code)  🔒 per-room lock
    R->>E: applyIntent(game, playerId, intent, {now, rng})
    E-->>R: new Game  or  error
    R->>S: set(game)
    R->>R: sync phase timer · bots · empty-room cleanup
    loop every socket in the room
        R->>E: viewFor(game, playerId)
        R-->>C: game:view (filtered PlayerView)
    end
    H-->>C: ack { ok } / { ok:false, error }
```

### The state machine

```mermaid
stateDiagram-v2
    [*] --> LOBBY
    LOBBY --> ROLE_REVEAL: host starts (5–12 players)
    ROLE_REVEAL --> NIGHT: all ready / timer
    NIGHT --> NIGHT_RESULTS: all actors acted / timer
    NIGHT_RESULTS --> GAME_OVER: win check
    NIGHT_RESULTS --> DISCUSSION: no winner
    DISCUSSION --> VOTING: all ready / timer
    VOTING --> DEFENSE: clear leader (last words on)
    VOTING --> VOTE_RESULTS: tie / skip / last words off
    DEFENSE --> VOTE_RESULTS: accused rests case / timer
    VOTE_RESULTS --> GAME_OVER: Jester voted out, or win check
    VOTE_RESULTS --> NIGHT: no winner
    GAME_OVER --> LOBBY: host plays again (same room & players)
```

- The engine (`server/src/engine/game.ts`) is a set of **pure functions**: `applyIntent(game, playerId, intent, ctx)`, `advance(game, ctx)`, `tick(game, ctx)`. Time and randomness are injected via `ctx`, so every rule is deterministic and unit-testable without sockets or timers.
- Each intent is checked against the **current phase, the player's role and whether they are alive**. Anything invalid returns an error and the state is left unchanged.
- **Timers live on the server.** Clients get `phaseEndsAt` plus `serverNow` (to correct clock skew) and only *display* a countdown. When everyone required has acted, the deadline is pulled in to `now + 2.5s`, so the last action is visible before the phase ends.

### Anti-cheat: the filtered view

The full `Game` object (with every role and every seat's reconnection token) **never leaves the server**. The only way state reaches a client is `viewFor(game, playerId)` in `server/src/engine/view.ts`, which builds a `PlayerView` for one specific person:

| Information | Who receives it |
|---|---|
| Your own role | You |
| Another player's role | Fellow Mafia (Mafia only) · spectators (dead) · anyone, once that role is revealed by death or at game over |
| Mafia's live night picks | Living Mafia and spectators |
| Doctor's save / Detective's target | The Doctor / Detective (own pick) and spectators |
| Detective results | **Only the Detective** |
| "Doctor saved someone" | Everyone, but never *who* |
| Votes | Public during voting (that is the game) |
| Mafia chat / ghost chat | Mafia + dead / dead only (everyone at game over) |
| Match timeline | Everyone, at game over only |
| Seat tokens | Nobody, ever |

Reading the WebSocket frames in DevTools therefore reveals nothing you couldn't see on screen. Tests check this directly, including that no view contains any player's token.

A small design touch on the same theme: while the special roles act at night, **Villagers can privately tap a "suspect"** (local only). Everyone touches their phone during the night, so nobody can tell who has a night role by watching who taps.

### Reconnection and room lifecycle

- On join, the server issues a random `playerToken`, which the client keeps in `localStorage`. On reconnect, `room:rejoin {code, token}` restores the seat, role and current view. If the same seat is opened in another tab, the newest connection wins.
- Other players see a pulsing "reconnecting" badge on that avatar, plus toasts ("Priya reconnected").
- **Host handover**: if the host leaves, or stays disconnected for 15s, hosting passes to the next connected player in seat order.
- **No stalling**: a player disconnected for more than 15s stops counting toward "everyone has acted", so one dropped phone can't hold the whole table until the timer runs out. If they come back in time, they can still act.
- Disconnected players are dropped from a *lobby* after 60s. **Rooms with no connected humans are deleted after 10 minutes.**

### Rate limits

Limits are keyed by **seat** (room code + player id), not by socket, so reconnecting or opening extra tabs doesn't reset them: 40 game events and 6 chat messages per 5s. Entering rooms is limited **per IP**: 10 room creations and 60 join/rejoin attempts a minute, generous enough for a friend group on one Wi-Fi, but it slows anyone guessing room codes.

### Ready for Redis

`RoomStore` is an async interface (`get/set/delete/has`) with an in-memory implementation. All mutations go through `RoomManager.mutate()`, which serializes access per room (a promise-chain lock) and then broadcasts filtered views using `io.in(room).fetchSockets()`, which already works across nodes with the Socket.io Redis adapter. To scale out: add a `RedisRoomStore`, the Redis adapter and a distributed lock, and move phase timers to a shared scheduler (for example, a sorted set of `phaseEndsAt`).

## Testing

```bash
npm test
```

- `engine/engine.test.ts` (55 tests): role scaling and toggles, the lobby, the phase machine and timers, early phase end, the disconnect grace period, night resolution (Mafia majority, random ties, Doctor saves, the no-repeat rule), Detective rules, vote tallying (ties, skip), last words (trial, changing votes, who may speak, resting your case), every win condition including the Jester, leaving mid-game, play again, and **`viewFor` filtering** (role visibility per viewer, Detective privacy, Mafia picks, chat channels, token leakage).
- `socket/server.test.ts`: a real Socket.io server on a random port; create/join/start with five clients, filtered views per client, rejecting a phase-invalid action, disconnect → rejoin with a token, bad tokens refused, bots only in dev rooms.
- `socket/rateLimit.test.ts`: sliding window, per-key isolation, pruning, proxy-aware client IP.
- `socket/bots.test.ts`: **plays 300 complete random games** (5–12 players) through the engine and asserts each one terminates with a consistent winner, and that `viewFor` never throws for any seat at any point.

## Design system: "Noir village at midnight"

| Token | Value |
|---|---|
| Night sky | `#0B0B1A → #05050C` |
| Day sky | `#F4A261 → #E76F51` (crossfaded) |
| Mafia | `#D62839` blood crimson |
| Doctor | `#2EC4B6` emerald |
| Detective | `#4CC9F0` electric blue |
| Villager | `#E9D8A6` parchment |
| Jester | `#9D4EDD` violet |
| Display / UI type | Cinzel / Inter, tabular figures for timers |

Theme tokens are CSS variables switched by `data-time="night|day"` on `<html>` and exposed to Tailwind v4 through `@theme`. Surfaces are glass (backdrop blur, a 1px light border, an inner glow), and an SVG-noise film grain sits on top of everything.

**Motion**: Framer Motion handles UI, layout and springs (seats flying into the circle, vote counters, reticles, stamps). GSAP handles the cinematic timelines (nightfall vignette, sunrise sweep, victory takeover). A custom canvas handles stars, dust and particle bursts. Everything checks `prefers-reduced-motion` *and* the in-app setting, falling back to simple fades.

## Deployment

**Render**: push the repo, then *New → Blueprint* and select `render.yaml`. It creates two free services:

- **`nightfall`**: the Socket.io game server, which also serves the client. On the free plan it sleeps when idle.
- **`nightfall-web`**: the client as a static site on Render's CDN. It never sleeps, so the page opens instantly and shows a *"Waking up the city…"* screen while the game server spins up. **Share this URL.**

  It finds the game server through `VITE_SERVER_URL` in `render.yaml`; change that value if you fork the repo.

Link-preview tags use Render's `RENDER_EXTERNAL_URL` at build time (or `VITE_PUBLIC_URL`).

**Railway**: `railway.json` is included (same build and start commands, health check at `/health`).

| Env var | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | HTTP port |
| `DISABLE_DEV` | `false` | Set `true` to disable `?dev=1` bots in production |
| `TRUST_PROXY` | `false` | Set `true` behind a reverse proxy (Render, Railway) so per-IP rate limits read `X-Forwarded-For` (set in `render.yaml`; add it in Railway's dashboard) |
| `CORS_ORIGIN` | any | Comma-separated origins if the client is hosted separately (`VITE_SERVER_URL` on the client) |

## Project structure

<details>
<summary>Expand</summary>

```
shared/src/        types.ts · events.ts · constants.ts
server/src/
  engine/          types · rng · roles · resolve · game (FSM) · view (anti-cheat) · tests
  rooms/           roomCode · RoomStore · RoomManager (locks, timers, bots, broadcast)
  socket/          handlers (validation, rate limits) · bots · tests
  app.ts index.ts
client/src/
  net/             typed socket API · session persistence
  store/           zustand game store · persisted prefs
  screens/         Landing · Lobby · RoleReveal · Night · Dawn · Day · GameOver
  components/      PlayerCircle · Avatar · RoleCard · CountdownRing · Chat · GameShell · …
  fx/              Atmosphere · scenes/ (Village · Noir · Forest · Gothic · Smoke) · Cinematics (GSAP) · ParticleBurst · …
scripts/           gen-sounds.mjs · playtest.mjs
```
</details>
