/* Turns a Stats API roster into the lobby overlay's cards: the player's best rank across every ranked
   playlist, MMR and matches for the match's playlist, best title,
   Steam avatar, smurf flag, and the team-strength tag. Each player is pushed as soon as their data lands,
   so the cards flip one by one. Keeps the whole lobby as state, for reconnecting overlays and chat commands. */
import type { Bus } from "./bus.ts";
import type { Match, Player } from "./game.ts";
import { log } from "./log.ts";
import {
  bestRank, bestTitle, divisionShort, logRanksFailure, PLAYLIST_BY_SIZE, PLAYLIST_NAME, RANKED_SHORT, rankFor, rankShort, tierFamily,
  type MmrEntry, type RanksApi,
} from "./ranks.ts";
import { steamAvatars } from "./steam.ts";
import type { Settings } from "./store.ts";

export interface CardData {
  /** best rank across all ranked playlists, and which playlist it is from ("2V2") */
  rank?: string; division?: string; tier?: number; tierFamily?: string; rankPlaylist?: string; rankPlaylistId?: number;
  /** the match's own playlist: MMR and matches (team strength, the crown), its tier (smurf check) */
  mmr?: number | null; matches?: number | null; playlistTier?: number;
  title?: string | null; titleShort?: string | null; titleColor?: string | null; titleGlow?: string | null; titleCount?: number; avatarUrl?: string; smurf?: boolean;
  ranks?: { duel: number | null; doubles: number | null; standard: number | null };
}
export interface LobbyPlayer { id: string; name: string; team: number; bot: boolean; data: CardData }
export interface LobbyState {
  guid: string;
  me: string;
  mode: string;
  playlist: string;
  playlistId: number;
  phase: "intro" | "collected" | "hidden";
  players: LobbyPlayer[];
  strength: { team: number; state: "underdog" | "favored" | "even"; diff: number } | null;
  startedAt: number;
}

const CASUAL_TO_RANKED: Record<number, number> = { 1: 10, 2: 11, 3: 13 };

export class Lobby {
  state: LobbyState | null = null;
  /** the last match's lobby, kept for chat commands asked after the match ends */
  previous: LobbyState | null = null;
  /** the streamer's own ranks as fetched with the lobby: the pre-match baseline */
  myEntry: MmrEntry | null = null;
  private bus: Bus;
  private api: RanksApi;
  private steamKey: string;
  private settings: () => Settings;
  private collectTimer: NodeJS.Timeout | null = null;

  constructor(opts: { bus: Bus; api: RanksApi; steamKey: string; settings: () => Settings }) {
    this.bus = opts.bus;
    this.api = opts.api;
    this.steamKey = opts.steamKey;
    this.settings = opts.settings;
  }

  /** the ranked playlist whose ranks the cards show */
  rankedPlaylist(match: Match) {
    const size = Math.max(...[0, 1].map((t) => [...match.players.values()].filter((p) => p.team === t).length));
    const pid = match.playlistId ?? PLAYLIST_BY_SIZE[size] ?? 11;
    return CASUAL_TO_RANKED[pid] ?? pid;
  }

  async open(match: Match) {
    const playlistId = this.rankedPlaylist(match);
    const casual = match.playlistId != null && match.playlistId in CASUAL_TO_RANKED;
    const players = [...match.players.values()].filter((p) => p.team === 0 || p.team === 1);
    this.state = {
      guid: match.guid,
      me: match.myId,
      mode: PLAYLIST_NAME[playlistId] ?? "PARTIDA",
      playlist: casual ? "CASUAL" : "CLASIFICATORIA",
      playlistId,
      phase: "intro",
      players: players.map((p) => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, data: p.bot ? { rank: "BOT", mmr: null, matches: null } : {} })),
      strength: null,
      startedAt: Date.now(),
    };
    log("lobby", `${players.length} players, playlist ${playlistId}`);
    this.bus.send("lobby.start", this.startPayload());
    this.scheduleCollect();
    await this.enrich(players.filter((p) => !p.bot));
  }

  /** someone joined mid-match (a replacement): fetch and resend the whole lobby */
  async join(player: Player) {
    if (!this.state || this.state.players.some((p) => p.id === player.id)) return;
    this.state.players.push({ id: player.id, name: player.name, team: player.team, bot: player.bot, data: {} });
    this.bus.send("lobby.restore", this.state);
    if (!player.bot) await this.enrich([player]);
  }

  private startPayload() {
    const s = this.state!;
    return { me: s.me, mode: s.mode, playlist: s.playlist, players: s.players.map(({ id, name, team }) => ({ id, name, team })) };
  }

  private async enrich(players: Player[]) {
    const state = this.state;
    if (!state || !this.api.enabled) return;
    const ids = players.map((p) => p.id);
    const [entries, avatars] = await Promise.all([
      this.api.mmrBulk(ids).catch((e) => { logRanksFailure("lobby", e); return new Map<string, MmrEntry>(); }),
      steamAvatars(this.steamKey, ids),
    ]);
    if (this.state !== state) return; // a newer match took over
    for (const p of players) {
      const entry = entries.get(p.id);
      if (p.id === state.me && entry) this.myEntry = entry;
      const r = rankFor(entry, state.playlistId);
      const best = bestRank(entry, state.playlistId) ?? r;
      const pick = (pid: number) => rankFor(entry, pid)?.mmr ?? null;
      this.update(p.id, {
        rank: best ? rankShort(best.tier) : "—",
        division: best ? divisionShort(best.division) : "",
        tier: best?.tier,
        tierFamily: best ? tierFamily(best.tier) : undefined,
        rankPlaylist: best ? RANKED_SHORT[best.playlistId] ?? "" : undefined,
        rankPlaylistId: best?.playlistId,
        playlistTier: r?.tier,
        mmr: r?.mmr ?? null,
        matches: r?.matchesPlayed ?? null,
        avatarUrl: avatars.get(p.id),
        ranks: { duel: pick(10), doubles: pick(11), standard: pick(13) },
      });
    }
    this.sendStrength();
    // titles one by one (cached 6 h by the API); the smurf check needs the title count
    await Promise.all(players.map(async (p) => {
      try {
        const t = await this.api.titles(p.id);
        if (this.state !== state) return;
        const title = bestTitle(t.titles);
        this.update(p.id, { title: title?.text ?? null, titleShort: title?.short ?? null, titleColor: title?.color ?? null, titleGlow: title?.glow ?? null, titleCount: t.count });
      } catch (e) {
        logRanksFailure("titles", e);
        if (this.state === state) this.update(p.id, { title: null });
      }
    }));
  }

  private update(id: string, patch: CardData) {
    const player = this.state?.players.find((p) => p.id === id);
    if (!player) return;
    player.data = { ...player.data, ...patch };
    player.data.smurf = this.isSmurf(player.data);
    this.bus.send("lobby.update", { id, data: player.data });
  }

  isSmurf(d: CardData) {
    const s = this.settings().smurf;
    // judged on the match's own playlist: a high rank there with few games played in it
    const tier = d.playlistTier ?? d.tier;
    if (!s.enabled || tier == null || d.matches == null) return false;
    if (tier < s.minTier || d.matches > s.maxMatches) return false;
    if (s.maxTitles > 0 && d.titleCount != null && d.titleCount > s.maxTitles) return false;
    return true;
  }

  /** re-evaluate every card after the dashboard changes the smurf thresholds */
  refreshSmurfs() {
    for (const p of this.state?.players ?? []) {
      const next = this.isSmurf(p.data);
      if (next !== p.data.smurf) this.update(p.id, {});
    }
  }

  private sendStrength() {
    const s = this.state;
    if (!s) return;
    const me = s.players.find((p) => p.id === s.me);
    if (!me) return;
    const avg = (team: number) => {
      const v = s.players.filter((p) => p.team === team && p.data.mmr != null).map((p) => p.data.mmr!);
      return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
    };
    const mine = avg(me.team), theirs = avg(1 - me.team);
    if (mine == null || theirs == null) return;
    const diff = Math.round(mine - theirs);
    const state = Math.abs(diff) <= this.settings().evenWithin ? "even" : diff < 0 ? "underdog" : "favored";
    s.strength = { team: me.team, state, diff };
    this.bus.send("lobby.strength", s.strength);
  }

  /** fallback when no kickoff event arrives: collect anyway after the intro plus 10 s */
  private scheduleCollect() {
    if (this.collectTimer) clearTimeout(this.collectTimer);
    this.collectTimer = setTimeout(() => this.collect(), (this.settings().lobbyMinShowSec + 10) * 1000);
  }

  /** kickoff: collect once the intro has been up long enough */
  kickoff() {
    const s = this.state;
    if (!s || s.phase !== "intro") return;
    const wait = Math.max(0, s.startedAt + this.settings().lobbyMinShowSec * 1000 - Date.now());
    if (this.collectTimer) clearTimeout(this.collectTimer);
    this.collectTimer = setTimeout(() => this.collect(), wait);
  }

  collect() {
    if (!this.state || this.state.phase === "collected") return;
    this.state.phase = "collected";
    this.bus.send("lobby.collect");
  }

  /** tablet: play the intro again from the current data */
  replay() {
    if (!this.state) return;
    this.state.phase = "intro";
    this.state.startedAt = Date.now();
    this.bus.send("lobby.restore", { ...this.state, phase: "intro", replay: true });
  }

  hide() {
    if (this.state) this.state.phase = "hidden";
    this.bus.send("lobby.reset");
  }

  clear() {
    if (this.collectTimer) clearTimeout(this.collectTimer);
    if (this.state) this.previous = this.state;
    this.state = null;
    this.bus.send("lobby.reset");
  }
}
