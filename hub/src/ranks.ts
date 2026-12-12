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

/* titles: rank tokens become short ranks, other tokens vanish */
const RANK_TOKENS: Record<string, string> = {
  bronze: "B3", silver: "S3", gold: "G3", platinum: "P3", diamond: "D3", champion: "C3",
  grandchampion: "GC3", legend: "SSL", supersoniclegend: "SSL",
};
export function titleText(text: string) {
  return text
    .replace(/\{[^}]*\}/g, (token) => RANK_TOKENS[token.replace(/^\{|\}$/g, "").replace(/^rank\s*:\s*/i, "").toLowerCase().replace(/[^a-z]/g, "")] ?? "")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s:–-]+$/, "")
    .trim();
}

/** Higher is more prestigious: RLCS/world titles, then SSL and GC season titles (newest first), tournaments, the rest. */
function titleScore(t: Title): number {
  const id = t.id, cat = t.category ?? "", text = t.text;
  const season = Number(/^S(\d+)\b/i.exec(text)?.[1] ?? /^Season\s*(\d+)/i.exec(text)?.[1] ?? /Season(\d+)/i.exec(id)?.[1] ?? 0);
  if (/RLCS|World_?Cup|Worlds|Major/i.test(id) || /^RLCS/i.test(cat)) return /Champion|Winner/i.test(text + id) ? 1000 : 950;
  if (/Supersonic|Legend/i.test(text + id) && season) return 900 + season;
  if (/Grand ?Champion/i.test(text + id) && season) return 800 + season;
  if (/^AutoTour_/i.test(id) || /Tournament/i.test(text)) {
    const tok = /\{([^}]*)\}/.exec(text)?.[1]?.toLowerCase().replace(/[^a-z]/g, "") ?? "";
    const order = ["bronze", "silver", "gold", "platinum", "diamond", "champion", "grandchampion", "supersoniclegend"];
    return 500 + Math.max(0, order.indexOf(tok)) * 20 + season;
  }
  if (/Champion/i.test(text) && season) return 400 + season;
  if (season) return 300 + season;
  if (t.statName) return 100;
  return 200;
}

export function bestTitle(titles: Title[]): string | null {
  let best: Title | null = null, score = -1;
  for (const t of titles) {
    const s = titleScore(t);
    if (s > score) { best = t; score = s; }
  }
  return best ? titleText(best.text) || null : null;
}

export function logRanksFailure(scope: string, e: unknown) {
  const err = e as RanksError;
  if (err?.code === "PLAYER_NOT_FOUND" || err?.code === "NOT_FOUND") log(scope, "player not found");
  else warn(scope, err?.code ?? "", err?.message ?? e);
}
