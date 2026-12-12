/* The streamer's own ranks API (contract v1.3). Trimmed from the reference client in Rocket Coach
   (packages/core/src/rl-api/client.ts): same retry rules, only the routes the hub needs. Server-side only. */
import { log, warn } from "./log.ts";

export interface Rank {
  playlistId: number;
  playlist: string;
  ranked: boolean;
  rank: string;
  division: string | null;
  tier: number;
  iconUrl: string | null;
  mmr: number;
  matchesPlayed: number;
  streak: number;
}
export interface MmrEntry { player: { id: string; platform: string; name: string }; ranks: Rank[] }
export interface Title {
  id: string; text: string; category: string | null; color: string | null; glow: string | null; statName: string | null; known: boolean;
}
export interface PlayerTitles { player: { id: string; platform: string; name: string }; count: number; titles: Title[] }
type BulkItem<T> = { input: string; ok: true; data: T } | { input: string; ok: false; error: { code: string; message: string } };

export class RanksError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class RanksApi {
  private baseUrl: string;
  private apiKey: string;
  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl;
    this.apiKey = apiKey;
  }

  get enabled() { return Boolean(this.baseUrl && this.apiKey); }

  async mmr(playerId: string): Promise<MmrEntry> {
    return (await this.get<MmrEntry>(`/v1/players/${encodeURIComponent(playerId)}/mmr`)).data;
  }

  /** one result per distinct id; a bad id fails only its own entry */
  async mmrBulk(ids: string[]): Promise<Map<string, MmrEntry>> {
    const out = new Map<string, MmrEntry>();
    const unique = [...new Set(ids)];
    for (let i = 0; i < unique.length; i += 25) {
      const page = unique.slice(i, i + 25).map(encodeURIComponent).join(",");
      const res = await this.get<{ results: BulkItem<MmrEntry>[] }>(`/v1/players/mmr?playerIds=${page}`);
      for (const item of res.data.results) if (item.ok) out.set(item.input, item.data);
    }
    return out;
  }

  async titles(playerId: string): Promise<PlayerTitles> {
    return (await this.get<PlayerTitles>(`/v1/players/${encodeURIComponent(playerId)}/titles`)).data;
  }

  async health(): Promise<boolean> {
    try {
      const r = await fetch(new URL("/health", this.baseUrl), { signal: AbortSignal.timeout(5000) });
      return r.ok && (await r.json()).status === "ok";
    } catch {
      return false;
    }
  }

  private async get<T>(path: string): Promise<{ data: T }> {
    for (let attempt = 0; ; attempt++) {
      let status = 0, code = "NETWORK", message = "", retryAfter = 0;
      try {
        const res = await fetch(new URL(path, this.baseUrl), {
          headers: { Authorization: `Bearer ${this.apiKey}`, Accept: "application/json" },
          signal: AbortSignal.timeout(20_000),
        });
        const body: any = await res.json().catch(() => null);
        if (res.ok && body && "data" in body) return body;
        status = res.status;
        code = body?.error?.code ?? "BAD_RESPONSE";
        message = body?.error?.message ?? `HTTP ${res.status}`;
        retryAfter = Number(res.headers.get("retry-after")) || 0;
      } catch (e) {
        message = (e as Error).message;
        code = (e as Error).name === "TimeoutError" ? "TIMEOUT" : "NETWORK";
      }
      const retryable = [0, 429, 500, 502, 504].includes(status);
      if (!retryable || attempt >= 2) throw new RanksError(status, code, message);
      const wait = status === 429 ? retryAfter || 3 : 2 ** attempt;
      if (wait > 10) throw new RanksError(status, code, message);
      await sleep(wait * 1000 + Math.random() * 250);
    }
  }
}

/* ------------------------------------------------------------------ shaping for the overlay */

export const PLAYLIST_BY_SIZE: Record<number, number> = { 1: 10, 2: 11, 3: 13 };
export const PLAYLIST_NAME: Record<number, string> = { 10: "DUELO 1V1", 11: "DOBLES 2V2", 13: "ESTÁNDAR 3V3", 1: "DUELO CASUAL", 2: "DOBLES CASUAL", 3: "ESTÁNDAR CASUAL" };
const FAMILY_SHORT = ["B", "S", "G", "P", "D", "C", "GC"];
const FAMILY_KEY = ["bronze", "silver", "gold", "platinum", "diamond", "champion", "gc"];

export const rankShort = (tier: number) =>
  tier <= 0 ? "SR" : tier >= 22 ? "SSL" : `${FAMILY_SHORT[Math.floor((tier - 1) / 3)]}${((tier - 1) % 3) + 1}`;
export const tierFamily = (tier: number) =>
  tier <= 0 ? "unranked" : tier >= 22 ? "ssl" : FAMILY_KEY[Math.floor((tier - 1) / 3)];
export const divisionShort = (division: string | null) => {
  const m = division?.match(/\b(I{1,3}|IV)\b/);
  return m ? `DIV ${m[1]}` : "";
};
export const rankFor = (entry: MmrEntry | undefined, playlistId: number) =>
  entry?.ranks.find((r) => r.playlistId === playlistId);

/** lexicographic: the first field that differs decides */
function beats(a: number[], b: number[]) {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i];
  return false;
}

/** ranked playlists that count for a player's best rank (tournament ranks are their own ladder) */
export const RANKED_SHORT: Record<number, string> = { 10: "1V1", 11: "2V2", 13: "3V3", 27: "HOOPS", 28: "RUMBLE", 29: "DROPSHOT", 30: "SNOWDAY" };
const divisionNumber = (division: string | null) => ["I", "II", "III", "IV"].indexOf(division?.match(/\b(I{1,3}|IV)\b/)?.[1] ?? "") + 1;

/** the highest rank across every ranked playlist; ties go to the match's own playlist, then the core three */
export function bestRank(entry: MmrEntry | undefined, prefer?: number): Rank | undefined {
  const weight = (r: Rank) => [r.tier, divisionNumber(r.division), r.playlistId === prefer ? 2 : [10, 11, 13].includes(r.playlistId) ? 1 : 0];
  let best: Rank | undefined, bw: number[] = [];
  for (const r of entry?.ranks ?? []) {
    if (!(r.playlistId in RANKED_SHORT) || r.tier <= 0) continue;
    const w = weight(r);
    if (!best || beats(w, bw)) { best = r; bw = w; }
  }
  return best;
}

/* titles: rank tokens are spelled out ("S24 {Diamond} Tournament Winner" -> "S24 Diamond Tournament Winner"),
   other tokens ({StatValue}, flags) vanish */
const RANK_TOKENS: Record<string, string> = {
  bronze: "Bronze", silver: "Silver", gold: "Gold", platinum: "Platinum", diamond: "Diamond", champion: "Champion",
  grandchampion: "Grand Champion", legend: "Supersonic Legend", supersoniclegend: "Supersonic Legend",
};
/* the compact form, for a card where the spelled-out title will not fit */
const RANK_SHORT_TOKENS: Record<string, string> = {
  bronze: "B3", silver: "S3", gold: "G3", platinum: "P3", diamond: "D3", champion: "C3",
  grandchampion: "GC3", legend: "SSL", supersoniclegend: "SSL",
};
const tokenKey = (token: string) => token.replace(/^\{|\}$/g, "").replace(/^rank\s*:\s*/i, "").toLowerCase().replace(/[^a-z]/g, "");
export function titleText(text: string, short = false) {
  const tokens = short ? RANK_SHORT_TOKENS : RANK_TOKENS;
  return text
    .replace(/\{[^}]*\}/g, (token) => tokens[tokenKey(token)] ?? "")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s:–-]+$/, "")
    .trim();
}

/* rank words in a title, worst to best: matched on letters only, so "Grand_Champion", "GrandChampion",
   "{grand_champion}" and "Grand Champion" are all the same rank */
const RANK_ORDER = ["bronze", "silver", "gold", "platinum", "diamond", "champion", "grandchampion", "supersoniclegend"];
function titleRank(t: Title): number {
  const letters = `${t.text} ${t.id}`.toLowerCase().replace(/[^a-z]/g, "");
  if (/supersonic|legend/.test(letters)) return 7;
  for (let i = RANK_ORDER.length - 2; i >= 0; i--) if (letters.includes(RANK_ORDER[i])) return i;
  return -1;
}

/** free-to-play seasons ("S23 ...") come after the legacy ones ("Season 14 ..."): S-numbers rank above them */
function titleSeason(t: Title): number {
  const text = titleText(t.text);
  const fresh = /^S(\d+)\b/i.exec(text) ?? /\bS(\d+)\b/i.exec(text);
  if (fresh) return 1000 + Number(fresh[1]);
  const legacy = /\bSeason\s*(\d+)\b/i.exec(text) ?? /^Season(\d+)/i.exec(t.id);
  return legacy ? Number(legacy[1]) : 0;
}

const isSeasonTitle = (t: Title) =>
  /^SZN_/i.test(t.category ?? "") || t.category === "Champion" || /^Season\d+/i.test(t.id)
  || /^S\d+_(Grand_?Champion|Super_?Sonic_?Legend|Champion)/i.test(t.id)
  // "S23 Grand Champion", "S23 {GrandChampion} Season", "Season 14 Champion": a season and a rank, no tournament
  || (titleSeason(t) > 0 && titleRank(t) >= 0 && !/tournament|AutoTour/i.test(t.text + t.id));

/**
 * Most prestigious first, compared field by field: RLCS / world titles, then season rank rewards
 * (SSL above GC above Champion, then the newest season), then tournament wins (by rank, then season),
 * then anything else with a season, plain titles, and stat trackers last.
 */
function titleScore(t: Title): number[] {
  const id = t.id, text = t.text, season = titleSeason(t), rank = titleRank(t);
  if (/RLCS|World_?Cup|Worlds|Major/i.test(id) || /^RLCS/i.test(t.category ?? "")) return [6, /Champion|Winner/i.test(text + id) ? 1 : 0, season];
  if (isSeasonTitle(t)) return [5, rank, season];
  if (/^AutoTour_/i.test(id) || /Tournament/i.test(text)) return [4, rank, season];
  if (t.statName || /^StatTitle/i.test(t.category ?? "")) return [0, 0, season];
  if (season) return [2, rank, season];
  return [1, 0, 0];
}

/** the game's own nameplate colors, "#rrggbb"; a black or missing glow is dropped */
const hex = (v: string | null) => (v && /^#?[0-9a-f]{6}$/i.test(v) ? `#${v.replace("#", "").toUpperCase()}` : null);

export interface ShownTitle { text: string; short: string; color: string | null; glow: string | null }

export function bestTitle(titles: Title[]): ShownTitle | null {
  let best: Title | null = null, score: number[] = [];
  for (const t of titles) {
    if (!titleText(t.text)) continue;
    const s = titleScore(t);
    if (!best || beats(s, score)) { best = t; score = s; }
  }
  if (!best) return null;
  const glow = hex(best.glow);
  return { text: titleText(best.text), short: titleText(best.text, true), color: hex(best.color), glow: glow === "#000000" ? null : glow };
}

export function logRanksFailure(scope: string, e: unknown) {
  const err = e as RanksError;
  if (err?.code === "PLAYER_NOT_FOUND" || err?.code === "NOT_FOUND") log(scope, "player not found");
  else warn(scope, err?.code ?? "", err?.message ?? e);
}
