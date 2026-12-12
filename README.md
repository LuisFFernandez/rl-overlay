# pardo0101 stream hub

Rocket League overlays, chat commands and a tablet dashboard, self-hosted on the LAN.

```
gaming PC                         Linux box (Docker)                 viewers / you
Rocket League Stats API :49123 ─▶ hub :8787 ─▶ /overlay/lobby.html  ─▶ OBS browser source
nowplaying.ps1 (Windows media) ─▶   │       ─▶ /dashboard/           ─▶ Android tablet
OBS websocket :4455           ◀─    │       ─▶ /cmd/<name>           ─▶ Streamer.bot ─▶ Twitch chat
                                    └─▶ your ranks API, Steam Web API (keys stay here)
```

## 1. Rocket League Stats API (gaming PC)

In `<Rocket League>\TAGame\Config\DefaultStatsAPI.ini`, set `PacketSendRate` above 0 (e.g. 30) and keep `Port=49123`.
The Linux box must reach that port (allow it in Windows Firewall for the LAN only).

## 2. Hub (Linux box)

```sh
cp .env.example .env   # fill in your id, keys, PC address
docker compose up -d --build
```

Dashboard: `http://<linux-box>:8787/dashboard/` on the tablet (tap the fullscreen button).
Without Docker: `cd hub && npm ci && npm start` (Node 24+, runs the TypeScript directly).

## 3. OBS

Browser sources, all 1920×1080 with a transparent background:

| Source | URL | Scenes |
|---|---|---|
| Lobby intro, edge stacks, statfeed stickers | `http://<linux-box>:8787/overlay/lobby.html` | Match |
| Goal strip, now playing, rank-change card | `http://<linux-box>:8787/overlay/hud.html` | Menu, Match |
| Chat sheet, song card, goal, rank-change card | `http://<linux-box>:8787/overlay/training.html` | Training |
| Keyboard and mouse (corner card, expands from the tablet) | `http://<linux-box>:8787/overlay/keys.html` | Match, Training |

In the training scene, put the game capture under `training.html` in the free area at
x 40–1440, y 236–1026 (scale it to about 1400×790, then add your 3D skew).
Every page has a sample mode for setting it up: add `?demo&preview` to the URL.

- Scenes named in the dashboard's Settings → OBS scenes (default `Menu`, `Entrenamiento`, `Partida`).
- Tools → WebSocket Server Settings: enable, set the password in `.env`.

## 4. Twitch chat

The hub reads `TWITCH_CHANNEL` chat anonymously (read-only, no token). If Streamer.bot replies under a
separate bot account, list it in `TWITCH_BOTS` so its replies print as the channel's own.

## 5. Music agent (gaming PC)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File agent\nowplaying.ps1 -Hub http://<linux-box>:8787
```

Must be Windows PowerShell 5.1 (`powershell`, not `pwsh`). Add `-Token <HUB_TOKEN>` if you set one.

## 5b. Keys agent (gaming PC)

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File agent\keys.ps1 -Hub http://<linux-box>:8787
```

Lights up held keys and mouse buttons on `keys.html`. It reports only while Rocket League is the focused
window, never reads mouse movement, and the hub passes on only keys bound to a game action. Bindings,
"Show what keys do" (the big view) and "On stream" are on the tablet. `-NoWheel` skips the mouse hook
that catches wheel ticks; `-DryRun -AnyWindow` prints held keys to test it.

## 6. Streamer.bot commands

For each of `!rank`, `!lobby`, `!title`, `!song`, `!mmr`: a Command trigger, then an action with
1. **Fetch URL**: `http://<linux-box>:8787/cmd/rank?q=%rawInputUrlEncoded%`, variable `reply`
   (`lobby`, `title`, `song`, `mmr` likewise).
2. **Twitch → Send Message to Channel**: `%reply%`.

Replies are Spanish plain text under 500 characters. `!rank` with no name answers for you, with a
lobby name answers for that player, otherwise tries it as an Epic name. `!lobby` and `!title`
keep answering about the last match after it ends.

## How matches are counted

Never from game events alone. After a match ends, the hub asks your ranks API again after
20, 40, 75, 120 and 240 s, until that playlist's `matchesPlayed` moves. Only then are the match,
its MMR delta, win/loss and any rank change recorded. Free play, training packs, bot games and
watching replays (you are not among the players) never start a lobby or count. Casual matches,
which have no rank to watch, count as "unconfirmed" when they really finished with humans on
both teams. Fix a wrong result or delete a match from the dashboard.

## Test without the game

```sh
cd hub
node tools/fake-rl.ts            # fake Stats API :49123 + fake ranks API :8790, plays one 3v3
RL_STATS_HOST=127.0.0.1 RANKS_API_URL=http://127.0.0.1:8790 RANKS_API_KEY=test \
RL_ME_ID='Steam|76561198000000001|0' node src/main.ts
```

Overlay demo with sample data and no hub: `overlay/lobby.html?demo&preview`.
