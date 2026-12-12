/* SQLite (node:sqlite, no native deps): settings as JSON rows, and one row per confirmed match. */
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { config } from "./config.ts";

export type Metric = "matches" | "wins" | "goals";

export interface Settings {
  scene: {
    auto: boolean;
    /** a new scene must hold this long before OBS switches (stops flicker in menus / replays) */
    holdSec: number;
    obs: { menu: string; training: string; match: string };
  };
  smurf: {
    enabled: boolean;
    /** flag at this tier or above (17 = Champion II) */
    minTier: number;
    /** ...with at most this many matches this season in the playlist */
    maxMatches: number;
    /** ...and at most this many titles unlocked (0 = ignore titles) */
    maxTitles: number;
  };
  /** team average MMR difference that still counts as PAREJO */
  evenWithin: number;
  /** playlist: "all", or a ranked playlist id (10, 11, 13); casual matches of that size count too */
  goal: { metric: Metric; target: number; start: string; due: string; label: string; playlist: "all" | number };
  session: { startedAt: string; startMmr: Record<string, number> };
  /** seconds after a match ends to re-ask the ranks API, until matchesPlayed moves */
  ranksDelaysSec: number[];
  /** the intro stays up at least this long before the cards collect */
  lobbyMinShowSec: number;
  /** whose statfeed stickers show beside the edge stacks */
  statfeed: "all" | "team" | "me";
  /** keys overlay: on stream, the big view with what each key does, and action -> inputs (agent codes) */
  keys: { show: boolean; expanded: boolean; binds: Record<string, string[]> };
}

const today = () => new Date().toISOString().slice(0, 10);

export const DEFAULTS: Settings = {
  scene: { auto: true, holdSec: 4, obs: { menu: "Menu", training: "Entrenamiento", match: "Partida" } },
  smurf: { enabled: true, minTier: 17, maxMatches: 60, maxTitles: 8 },
  evenWithin: 30,
  goal: { metric: "matches", target: 100, start: today(), due: "", label: "para el torneo", playlist: "all" },
  session: { startedAt: new Date().toISOString(), startMmr: {} },
  ranksDelaysSec: [20, 40, 75, 120, 240],
  lobbyMinShowSec: 7,
  statfeed: "all",
  keys: {
    show: true,
    expanded: false,
    binds: {
      throttle: ["W"], reverse: ["S"], steerLeft: ["A"], steerRight: ["D"],
      jump: ["Space", "WheelDown"], boost: ["MouseLeft"], powerslide: ["LShift"], airRoll: ["LShift"],
      airRollLeft: ["Q"], airRollRight: ["E"], ballCam: ["F"], rearView: [], useItem: ["R"], scoreboard: ["Tab"], resetShot: [],
    },
  },
};

export interface MatchRow {
  id: number;
  at: string;
  playlistId: number;
  mmrBefore: number | null;
  mmrAfter: number | null;
  delta: number | null;
  tierBefore: number | null;
  tierAfter: number | null;
  win: boolean | null;
  goals: number;
  /** true when the ranks API confirmed it (matchesPlayed moved) */
  confirmed: boolean;
}

fs.mkdirSync(config.dataDir, { recursive: true });
const db = new DatabaseSync(path.join(config.dataDir, "hub.db"));
db.exec(`
  pragma journal_mode = wal;
  create table if not exists settings (key text primary key, value text not null);
  create table if not exists matches (
    id integer primary key autoincrement,
    at text not null,
    playlist_id integer not null,
    mmr_before integer, mmr_after integer, delta integer,
    tier_before integer, tier_after integer,
    win integer, goals integer not null default 0,
    confirmed integer not null default 0
  );
`);

const merge = <T>(base: T, patch: unknown): T => {
  if (!patch || typeof patch !== "object" || Array.isArray(patch) || typeof base !== "object" || base === null || Array.isArray(base)) {
    return (patch === undefined ? base : patch) as T;
  }
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch)) out[k] = merge((base as Record<string, unknown>)[k], v);
  return out as T;
};

export function getSettings(): Settings {
  const row = db.prepare("select value from settings where key = 'settings'").get() as { value: string } | undefined;
  return merge(DEFAULTS, row ? JSON.parse(row.value) : {});
}

export function saveSettings(patch: unknown): Settings {
  const next = merge(getSettings(), patch);
  db.prepare("insert into settings (key, value) values ('settings', ?) on conflict(key) do update set value = excluded.value").run(JSON.stringify(next));
  return next;
}

const toRow = (r: Record<string, unknown>): MatchRow => ({
  id: Number(r.id),
  at: String(r.at),
  playlistId: Number(r.playlist_id),
  mmrBefore: r.mmr_before == null ? null : Number(r.mmr_before),
  mmrAfter: r.mmr_after == null ? null : Number(r.mmr_after),
  delta: r.delta == null ? null : Number(r.delta),
  tierBefore: r.tier_before == null ? null : Number(r.tier_before),
  tierAfter: r.tier_after == null ? null : Number(r.tier_after),
  win: r.win == null ? null : Boolean(r.win),
  goals: Number(r.goals),
  confirmed: Boolean(r.confirmed),
});

export function addMatch(m: Omit<MatchRow, "id">): MatchRow {
  const res = db.prepare(`insert into matches (at, playlist_id, mmr_before, mmr_after, delta, tier_before, tier_after, win, goals, confirmed)
    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    m.at, m.playlistId, m.mmrBefore, m.mmrAfter, m.delta, m.tierBefore, m.tierAfter,
    m.win == null ? null : Number(m.win), m.goals, Number(m.confirmed));
  return { ...m, id: Number(res.lastInsertRowid) };
}

export function matchesSince(isoOrDate: string): MatchRow[] {
  return (db.prepare("select * from matches where at >= ? order by at").all(isoOrDate) as Record<string, unknown>[]).map(toRow);
}

export function deleteMatch(id: number) {
  db.prepare("delete from matches where id = ?").run(id);
}

export function setMatchWin(id: number, win: boolean | null) {
  db.prepare("update matches set win = ? where id = ?").run(win == null ? null : Number(win), id);
}
