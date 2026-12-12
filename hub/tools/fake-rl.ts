/* Test double for a whole match, no game needed:
   - a Stats API TCP server on :49123 that plays a scripted 3v3 (load, kickoff, goals, statfeed, end)
   - a ranks API on :8790 that answers /mmr (bulk and single), /titles and /health, and bumps the
     streamer's matchesPlayed and MMR some seconds after the match ends, as the real one does late.
   Run the hub with RL_STATS_HOST=127.0.0.1 RANKS_API_URL=http://127.0.0.1:8790 RANKS_API_KEY=test
   RL_ME_ID=Steam|76561198000000001|0, then: node tools/fake-rl.ts */
import http from "node:http";
import net from "node:net";

const ME = "Steam|76561198000000001|0";
const players = [
  { PrimaryId: ME, Name: "Pardo", TeamNum: 0, Shortcut: 1 },
  { PrimaryId: "Epic|a1b2c3d4|0", Name: "mixel", TeamNum: 0, Shortcut: 2 },
  { PrimaryId: "Steam|76561198000000003|0", Name: "Nyde", TeamNum: 0, Shortcut: 3 },
  { PrimaryId: "PS4|vxity|0", Name: "vxity", TeamNum: 1, Shortcut: 4 },
  { PrimaryId: "Steam|76561198000000005|0", Name: "ashes", TeamNum: 1, Shortcut: 5 },
  { PrimaryId: "XboxOne|2535400000000006|0", Name: "m kaiser.", TeamNum: 1, Shortcut: 6 },
];
const RANKS: Record<string, [number, number, number][]> = {
  // [playlistId, tier, mmr]
  [ME]: [[10, 15, 923], [11, 17, 1252], [13, 17, 1266]],
  "Epic|a1b2c3d4|0": [[10, 16, 1040], [11, 18, 1388], [13, 18, 1341]],
  "Steam|76561198000000003|0": [[10, 14, 880], [11, 17, 1301], [13, 17, 1266]],
  "PS4|vxity|0": [[11, 19, 1402], [13, 19, 1438]],
  "Steam|76561198000000005|0": [[10, 15, 990], [11, 18, 1352], [13, 18, 1350]],
  "XboxOne|2535400000000006|0": [[10, 14, 870], [11, 16, 1190], [13, 16, 1211]],
};
const MATCHES: Record<string, number> = { "PS4|vxity|0": 14 };
let myMatches = 212;
let myStandard = 1266;
const TITLES: Record<string, string[]> = {
  [ME]: ["S23 Grand Champion", "S22 Champion", "Season 14 Grand Champion"],
  "Epic|a1b2c3d4|0": ["S22 Grand Champion"],
  "PS4|vxity|0": ["JSTNCRDBL"],
  "Steam|76561198000000005|0": ["S24 {Diamond} Tournament Winner", "S24 {GrandChampion} Tournament Winner", "S12 Champion"],
  "XboxOne|2535400000000006|0": ["I'm Zen"],
};
const NAMES = Object.fromEntries(players.map((p) => [p.PrimaryId, p.Name]));
const DIVS = ["Division I", "Division II", "Division III", "Division IV"];

function entry(id: string) {
  const r = RANKS[id];
  if (!r) return null;
  return {
    player: { id, platform: id.split("|")[0].toLowerCase(), name: NAMES[id] ?? id },
    ranks: r.map(([playlistId, tier, mmr]) => {
      const isMe = id === ME && playlistId === 13;
      const m = isMe ? myStandard : mmr;
      const t = isMe && myStandard >= 1275 ? 18 : tier;
      return {
        playlistId, playlist: { 10: "Duel", 11: "Doubles", 13: "Standard" }[playlistId], ranked: true,
        rank: "x", division: DIVS[(m >> 3) % 4], tier: t, iconUrl: null, mmr: m,
        matchesPlayed: isMe ? myMatches : MATCHES[id] ?? 200 + (m % 150), streak: 0,
      };
    }),
  };
}

http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const send = (code: number, body: unknown) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
  const meta = { cached: false, fetchedAt: new Date().toISOString() };
  if (url.pathname === "/health") return send(200, { status: "ok", auth: "ok", psynet: true });
  if (url.pathname === "/v1/players/mmr") {
    const ids = (url.searchParams.get("playerIds") ?? "").split(",").map(decodeURIComponent);
    // stagger like the real thing so the flips land one by one
    return setTimeout(() => send(200, { data: { results: ids.map((input) => { const e = entry(input); return e ? { input, ok: true, data: e, meta } : { input, ok: false, error: { code: "PLAYER_NOT_FOUND", message: "nope" } }; }) }, meta }), 600);
  }
  let m = /^\/v1\/players\/([^/]+)\/mmr$/.exec(url.pathname);
  if (m) { const e = entry(decodeURIComponent(m[1])); return e ? send(200, { data: { ...e, season: { rewardLevel: 0, rewardWins: 0 } }, meta }) : send(404, { error: { code: "PLAYER_NOT_FOUND", message: "nope" } }); }
  m = /^\/v1\/players\/([^/]+)\/titles$/.exec(url.pathname);
  if (m) {
    const id = decodeURIComponent(m[1]);
    const texts = TITLES[id] ?? [];
    return setTimeout(() => send(200, { data: { player: { id, platform: "steam", name: NAMES[id] }, count: id === "PS4|vxity|0" ? 2 : texts.length + 20,
      titles: texts.map((text, i) => ({ id: `T${i}_${text.replace(/\W/g, "")}`, text, category: null, color: null, glow: null, statName: null, known: true })) }, meta }), 300 + Math.random() * 900);
  }
  send(404, { error: { code: "NOT_FOUND", message: "nope" } });
}).listen(8790, () => console.log("fake ranks API on :8790"));

/* ---------------------------------------------------------------- the scripted match */
const clients = new Set<net.Socket>();
let started = false;
net.createServer((s) => {
  clients.add(s); s.on("close", () => clients.delete(s)); s.on("error", () => {});
  console.log("hub connected");
  if (!started) { started = true; void play(); }
})
  .listen(49123, () => console.log("fake Stats API on :49123"));

const emit = (Event: string, Data: unknown) => {
  // the game sends Data as an escaped JSON string; split writes to exercise the stream parser
  const raw = JSON.stringify({ Event, Data: JSON.stringify(Data) });
  for (const c of clients) { c.write(raw.slice(0, 40)); c.write(raw.slice(40)); }
};
/* scoreboard counters per player name; the game sends StatfeedEvent only for some of them */
const sb: Record<string, Record<string, number>> = {};
const bump = (name: string, ...keys: string[]) => { for (const k of keys) (sb[name] ??= {})[k] = (sb[name]?.[k] ?? 0) + 1; };
const update = (extra: Record<string, unknown> = {}) => emit("UpdateState", {
  MatchGuid: "FAKE-1",
  Players: players.map((p) => ({ ...p, Score: 0, Goals: 0, Shots: 0, Assists: 0, Saves: 0, Demos: 0, ...sb[p.Name] })),
  Game: { PlaylistId: 13, TimeSeconds: 300, bReplay: false, bHasWinner: false, Winner: "", Arena: "Stadium_P", Teams: [], ...extra },
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function play() {
  // time to open the overlay and the dashboard before the lobby loads
  const lead = Number(process.env.FAKE_LEAD_MS ?? 15000);
  console.log(`> match loads in ${lead / 1000} s`);
  await sleep(lead);
  console.log("> match loads");
  emit("MatchCreated", { MatchGuid: "FAKE-1" });
  const ticker = setInterval(() => update(), 200);
  await sleep(9000);
  console.log("> kickoff");
  emit("RoundStarted", { MatchGuid: "FAKE-1" });
  await sleep(4000);
  bump("Pardo", "Goals", "Shots");
  console.log("> Pardo scores");
  emit("GoalScored", { MatchGuid: "FAKE-1", GoalSpeed: 98.4, Scorer: { Name: "Pardo", Shortcut: 1, TeamNum: 0 } });
  emit("StatfeedEvent", { MatchGuid: "FAKE-1", EventName: "Goal", Type: "Goal", MainTarget: { Name: "Pardo", Shortcut: 1, TeamNum: 0 } });
  await sleep(3000);
  bump("vxity", "Saves");
  emit("StatfeedEvent", { MatchGuid: "FAKE-1", EventName: "EpicSave", Type: "Epic Save", MainTarget: { Name: "vxity", Shortcut: 4, TeamNum: 1 } });
  await sleep(2000);
  // no StatfeedEvent for these: the hub reads them off the scoreboard
  console.log("> ashes demos Nyde, mixel shoots (scoreboard only)");
  bump("ashes", "Demos");
  bump("mixel", "Shots");
  await sleep(3000);
  console.log("> match ends, blue wins");
  emit("MatchEnded", { MatchGuid: "FAKE-1", WinnerTeamNum: 0 });
  await sleep(3000);
  clearInterval(ticker);
  emit("MatchDestroyed", {});
  console.log("> back to menu; ranks API updates in 25 s");
  setTimeout(() => { myMatches += 1; myStandard += 11; console.log(`> ranks API now shows ${myMatches} matches, ${myStandard} MMR`); }, 25_000);
}
