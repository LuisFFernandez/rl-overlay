/* Matches, MMR and the tournament goal. A match is counted from the ranks API, never from game events:
   after it ends, the hub re-asks the API on a delay schedule until the playlist's matchesPlayed moves
   (ranks update well after the scoreboard). Only then is MMR delta, win and rank change known.
   If the API never moves (casual playlists) a match that really finished, with humans on both teams,
   is kept as unconfirmed with the game's own winner. */
import type { Bus } from "./bus.ts";
import type { Match } from "./game.ts";
import { log } from "./log.ts";
import { logRanksFailure, PLAYLIST_NAME, rankFor, rankShort, divisionShort, type MmrEntry, type RanksApi, type Rank } from "./ranks.ts";
import { addMatch, getSettings, matchesSince, saveSettings, type MatchRow } from "./store.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CASUAL_TO_RANKED: Record<number, number> = { 1: 10, 2: 11, 3: 13 };

export interface RankChange { playlistId: number; playlist: string; from: { tier: number; rank: string; division: string }; to: { tier: number; rank: string; division: string }; up: boolean; mmr: number; at: string }

export class Session {
  /** the streamer's latest ranks, by playlist */
  mine = new Map<number, Rank>();
  myName = "";
  lastRankChange: RankChange | null = null;
  private bus: Bus;
  private api: RanksApi;
  private meId: string;

  constructor(opts: { bus: Bus; api: RanksApi; meId: string }) {
    this.bus = opts.bus;
    this.api = opts.api;
    this.meId = opts.meId;
  }

  async refreshMine(): Promise<MmrEntry | null> {
    if (!this.api.enabled || !this.meId) return null;
    try {
      const entry = await this.api.mmr(this.meId);
      this.absorb(entry);
      return entry;
    } catch (e) {
      logRanksFailure("session", e);
      return null;
    }
  }

  absorb(entry: MmrEntry) {
    this.myName = entry.player.name;
    for (const r of entry.ranks) this.mine.set(r.playlistId, r);
    // the session's starting MMR is the first value seen per playlist after a reset
    const s = getSettings().session;
    const missing = entry.ranks.filter((r) => s.startMmr[r.playlistId] == null);
    if (missing.length) saveSettings({ session: { startMmr: Object.fromEntries(missing.map((r) => [r.playlistId, r.mmr])) } });
  }

  /** called when a match ends (or the streamer leaves); runs in the background */
  async confirm(match: Match, rankedId: number, baselineEntry: MmrEntry | null, finished: boolean) {
    const playlistId = match.playlistId ?? rankedId;
    const isCasual = playlistId in CASUAL_TO_RANKED;
    const before = rankFor(baselineEntry ?? undefined, rankedId) ?? this.mine.get(rankedId);
    const goals = match.myGoals;
    const gameWin = match.winnerTeam == null ? null : match.winnerTeam === match.myTeam;
    const humansBoth = [0, 1].every((t) => [...match.players.values()].some((p) => p.team === t && !p.bot));

    let after: Rank | undefined;
    if (!isCasual && before && this.api.enabled) {
      for (const sec of getSettings().ranksDelaysSec) {
        await sleep(sec * 1000);
        const entry = await this.refreshMine();
        const r = rankFor(entry ?? undefined, rankedId);
        if (r && r.matchesPlayed > before.matchesPlayed) { after = r; break; }
      }
    }

    let row: MatchRow | null = null;
    const at = new Date(match.startedAt).toISOString();
    if (after && before) {
      const delta = after.mmr - before.mmr;
      row = addMatch({
        at, playlistId: rankedId, mmrBefore: before.mmr, mmrAfter: after.mmr, delta,
        tierBefore: before.tier, tierAfter: after.tier,
        win: delta > 0 ? true : delta < 0 ? false : gameWin, goals, confirmed: true,
      });
      if (after.tier !== before.tier) this.rankChange(rankedId, before, after);
    } else if (finished && humansBoth) {
      row = addMatch({
        at, playlistId, mmrBefore: null, mmrAfter: null, delta: null,
        tierBefore: null, tierAfter: null, win: gameWin, goals, confirmed: false,
      });
    }
    if (row) {
      log("session", `match #${row.id} ${row.confirmed ? "confirmed" : "unconfirmed"} delta ${row.delta ?? "?"}`);
      this.bus.send("match", row);
      this.bus.send("session", this.summary());
      this.bus.send("goal", this.goal());
    } else {
      log("session", "match not counted (left early, never confirmed)");
    }
  }

  private rankChange(playlistId: number, from: Rank, to: Rank) {
    this.lastRankChange = {
      playlistId, playlist: PLAYLIST_NAME[playlistId] ?? "",
      from: { tier: from.tier, rank: rankShort(from.tier), division: divisionShort(from.division) },
      to: { tier: to.tier, rank: rankShort(to.tier), division: divisionShort(to.division) },
      up: to.tier > from.tier, mmr: to.mmr, at: new Date().toISOString(),
    };
    log("session", `rank ${this.lastRankChange.up ? "up" : "down"}: ${this.lastRankChange.from.rank} -> ${this.lastRankChange.to.rank}`);
    this.bus.send("rankchange", this.lastRankChange);
  }

  replayRankChange() {
    if (this.lastRankChange) this.bus.send("rankchange", { ...this.lastRankChange, replay: true });
  }

  reset() {
    saveSettings({ session: { startedAt: new Date().toISOString(), startMmr: null } });
    saveSettings({ session: { startMmr: Object.fromEntries([...this.mine].map(([pid, r]) => [pid, r.mmr])) } });
    this.bus.send("session", this.summary());
  }

  summary() {
    const s = getSettings().session;
    const rows = matchesSince(s.startedAt);
    const wins = rows.filter((r) => r.win === true).length;
    const losses = rows.filter((r) => r.win === false).length;
    const playlists = [...this.mine.values()]
      .filter((r) => [10, 11, 13].includes(r.playlistId))
      .map((r) => ({
        playlistId: r.playlistId, playlist: PLAYLIST_NAME[r.playlistId], rank: rankShort(r.tier), division: divisionShort(r.division),
        tier: r.tier, mmr: r.mmr, start: s.startMmr[r.playlistId] ?? null,
        delta: s.startMmr[r.playlistId] != null ? r.mmr - s.startMmr[r.playlistId] : null,
      }));
    return {
      startedAt: s.startedAt,
      matches: rows.length, wins, losses,
      delta: rows.reduce((sum, r) => sum + (r.delta ?? 0), 0),
      last: rows.at(-1) ?? null,
      recent: rows.slice(-10).reverse(),
      playlists,
    };
  }

  goal() {
    const g = getSettings().goal;
    const pid = g.playlist === "all" ? null : Number(g.playlist);
    const rows = matchesSince(g.start)
      .filter((r) => !g.due || r.at.slice(0, 10) <= g.due)
      .filter((r) => pid == null || (CASUAL_TO_RANKED[r.playlistId] ?? r.playlistId) === pid);
    const value = g.metric === "wins" ? rows.filter((r) => r.win === true).length
      : g.metric === "goals" ? rows.reduce((sum, r) => sum + r.goals, 0)
      : rows.length;
    const daysLeft = g.due ? Math.ceil((Date.parse(`${g.due}T23:59:59`) - Date.now()) / 86_400_000) : null;
    const mode = pid == null ? null : ({ 10: "1V1", 11: "2V2", 13: "3V3" } as Record<number, string>)[pid] ?? null;
    return { ...g, mode, value, daysLeft, done: value >= g.target };
  }
}
