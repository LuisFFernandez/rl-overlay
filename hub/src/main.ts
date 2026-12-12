/* pardo0101 stream hub. Runs on the Linux box (Docker), reads Rocket League's Stats API from the gaming
   PC, asks the ranks API, and feeds the overlays, the tablet dashboard and Streamer.bot chat commands. */
import { Bus } from "./bus.ts";
import { Chat } from "./chat.ts";
import { Commands } from "./commands.ts";
import { config } from "./config.ts";
import { Game, type Scene, type StatfeedItem } from "./game.ts";
import { HttpError, Router } from "./http.ts";
import { Keys } from "./keys.ts";
import { Lobby } from "./lobby.ts";
import { log, warn } from "./log.ts";
import { NowPlaying } from "./nowplaying.ts";
import { Obs } from "./obs.ts";
import { RanksApi } from "./ranks.ts";
import { Session } from "./session.ts";
import { StatsClient } from "./stats.ts";
import { deleteMatch, getSettings, saveSettings, setMatchWin } from "./store.ts";

const router = new Router();
const server = router.server();

const api = new RanksApi(config.ranksUrl, config.ranksKey);
const stats = new StatsClient(config.statsHost, config.statsPort);
const obs = new Obs(config.obsUrl, config.obsPassword);
const game = new Game({ meId: config.meId, meName: config.meName, holdMs: () => getSettings().scene.holdSec * 1000 });

let ranksOnline = false;
let manualScene: Scene | null = null;

const status = (): Record<string, unknown> => ({
  stats: stats.connected,
  ranks: api.enabled ? ranksOnline : null,
  obs: obs.enabled ? obs.connected : null,
  steam: Boolean(config.steamKey),
  nowPlaying: now.agentOnline,
  keys: keys.online,
  chat: chat.enabled ? chat.connected : null,
  me: Boolean(config.meId || config.meName),
  clients: bus.clients,
});

const snapshot = (): Record<string, unknown> => ({
  status: status(),
  scene: game.scene,
  sceneManual: manualScene,
  rawScene: game.rawScene,
  lobby: lobby.state,
  nowplaying: now.current,
  chat: chat.lines,
  session: session.summary(),
  goal: session.goal(),
  rankchange: session.lastRankChange,
  keys: keys.state(),
  settings: getSettings(),
});

const bus = new Bus(server, snapshot);
const now = new NowPlaying(bus);
const lobby = new Lobby({ bus, api, steamKey: config.steamKey, settings: getSettings });
const session = new Session({ bus, api, meId: config.meId });
const chat = new Chat({ bus, channel: config.twitchChannel, bots: config.twitchBots, onStatus: () => bus.send("status", status()) });
const commands = new Commands({ lobby, session, api, now });
const keys = new Keys({ bus, settings: getSettings, onStatus: () => bus.send("status", status()) });

/* ------------------------------------------------------------------ game -> everything */
stats.on("message", (m) => game.handle(m));
stats.on("status", () => bus.send("status", status()));

game.on("scene", async (scene: Scene, manual: boolean) => {
  if (!manual) manualScene = null;
  log("game", `scene ${scene}${manual ? " (manual)" : ""}`);
  bus.send("scene", { scene, manual });
  const s = getSettings().scene;
  if (s.auto || manual) await obs.setScene(s.obs[scene]);
});
game.on("lobby", (match) => void lobby.open(match).catch((e) => warn("lobby", e)));
game.on("join", (_match, player) => void lobby.join(player).catch((e) => warn("lobby", e)));
game.on("kickoff", () => lobby.kickoff());
game.on("goal", (g) => bus.send("goalscored", g));
game.on("statfeed", (f: StatfeedItem) => {
  const who = getSettings().statfeed;
  if (who === "all" || f.mine || (who === "team" && f.ally)) bus.send("statfeed", f);
});
const finish = (finished: boolean) => (match: any) => {
  const baseline = lobby.myEntry;
  const ranked = lobby.rankedPlaylist(match);
  void session.confirm(match, ranked, baseline, finished).catch((e) => warn("session", e));
};
game.on("ended", finish(true));
game.on("left", finish(false));
game.on("cleared", () => lobby.clear());

/* ------------------------------------------------------------------ HTTP */
router.static("/overlay/", config.overlayDir);
router.static("/dashboard/", config.dashboardDir);

router.get(/^\/health$/, () => ({ ok: true }));
router.get(/^\/api\/state$/, () => snapshot());
router.get(/^\/api\/obs\/scenes$/, () => obs.scenes());

router.post(/^\/api\/settings$/, (_req, _url, body) => {
  const next = saveSettings(body ?? {});
  lobby.refreshSmurfs();
  bus.send("settings", next);
  bus.send("goal", session.goal());
  return next;
});

router.post(/^\/api\/action$/, async (_req, _url, body) => {
  switch (body?.name) {
    case "lobby.replay": return lobby.replay();
    case "lobby.collect": return lobby.collect();
    case "lobby.hide": return lobby.hide();
    case "rank.replay": return session.replayRankChange();
    case "session.reset": return session.reset();
    case "ranks.refresh": return session.refreshMine().then(() => bus.send("session", session.summary()));
    case "scene.set": {
      const scene = body.scene as Scene;
      if (!["menu", "training", "match"].includes(scene)) throw new HttpError(400, "bad scene");
      manualScene = scene;
      game.force(scene);
      return;
    }
    case "scene.auto": {
      manualScene = null;
      bus.send("scene", { scene: game.scene, manual: false });
      const s = getSettings().scene;
      if (s.auto) await obs.setScene(s.obs[game.scene]);
      return;
    }
    default: throw new HttpError(400, "unknown action");
  }
});

router.post(/^\/api\/nowplaying$/, (_req, _url, body) => now.report(body ?? {}));
router.del(/^\/api\/matches\/(?<id>\d+)$/, (_req, url) => {
  deleteMatch(Number((url as any).params.id));
  bus.send("session", session.summary());
  bus.send("goal", session.goal());
});
router.post(/^\/api\/matches\/(?<id>\d+)\/win$/, (_req, url, body) => {
  setMatchWin(Number((url as any).params.id), body?.win ?? null);
  bus.send("session", session.summary());
  bus.send("goal", session.goal());
});

router.text(/^\/cmd\/(?<name>rank|lobby|title|song|mmr)$/, (_req, url) =>
  commands.run((url as any).params.name, url.searchParams.get("q") ?? ""));

/* ------------------------------------------------------------------ start */
server.listen(config.port, "0.0.0.0", () => {
  log("hub", `listening on :${config.port}  dashboard /dashboard/  overlays /overlay/`);
  if (!config.meId && !config.meName) warn("hub", "RL_ME_ID / RL_ME_NAME not set: the hub cannot tell which player is you");
  if (!api.enabled) warn("hub", "RANKS_API_URL / RANKS_API_KEY not set: no ranks");
});
stats.start();
obs.start();

const pollHealth = async () => {
  if (!api.enabled) return;
  const ok = await api.health();
  if (ok !== ranksOnline) { ranksOnline = ok; bus.send("status", status()); }
};
void pollHealth().then(() => session.refreshMine()).then(() => bus.send("session", session.summary()));
setInterval(pollHealth, 60_000).unref();
setInterval(() => bus.send("status", status()), 10_000).unref();

for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => { server.close(); process.exit(0); });
