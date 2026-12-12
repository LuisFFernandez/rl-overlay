/* Chat command replies, in Spanish, as plain text under Twitch's 500-character cap.
   Streamer.bot calls GET /cmd/<name>?q=<rawInput> with Fetch URL and posts the result. */
import type { Lobby } from "./lobby.ts";
import type { Session } from "./session.ts";
import { bestTitle, divisionShort, logRanksFailure, PLAYLIST_NAME, rankShort, type RanksApi } from "./ranks.ts";
import type { NowPlaying } from "./nowplaying.ts";

const cap = (s: string) => (s.length > 480 ? `${s.slice(0, 477)}…` : s);
const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const MODE: Record<number, string> = { 10: "Duelo", 11: "Dobles", 13: "Estándar" };
const fold = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

export class Commands {
  private lobby: Lobby;
  private session: Session;
  private api: RanksApi;
  private now: NowPlaying;

  constructor(opts: { lobby: Lobby; session: Session; api: RanksApi; now: NowPlaying }) {
    this.lobby = opts.lobby;
    this.session = opts.session;
    this.api = opts.api;
    this.now = opts.now;
  }

  async run(name: string, q: string): Promise<string> {
    q = q.trim().replace(/^@/, "");
    switch (name) {
      case "rank": return cap(await this.rank(q));
      case "lobby": return cap(this.lobbyLine());
      case "title": return cap(await this.title(q));
      case "song": return cap(this.song());
      case "mmr": return cap(await this.mmr());
      default: return "";
    }
  }

  /** the live lobby, or the one from the match that just ended */
  private get current() { return this.lobby.state ?? this.lobby.previous; }

  private findInLobby(q: string) {
    const players = this.current?.players ?? [];
    const f = fold(q);
    return players.find((p) => fold(p.name) === f) ?? players.find((p) => fold(p.name).includes(f));
  }

  private async rank(q: string) {
    if (!q) {
      if (!this.session.mine.size) await this.session.refreshMine();
      const parts = [10, 11, 13].map((pid) => this.session.mine.get(pid)).filter((r) => r != null)
        .map((r) => `${MODE[r.playlistId]} ${rankShort(r.tier)} ${divisionShort(r.division)} (${r.mmr})`.replace(/\s+\(/, " ("));
      return parts.length ? `${this.session.myName || "Pardo"} · ${parts.join(" · ")}` : "No pude leer los rangos ahora mismo.";
    }
    const p = this.findInLobby(q);
    if (p) {
      if (p.bot) return `${p.name} es un bot.`;
      const d = p.data;
      if (d.mmr == null) return `${p.name}: sin rango en ${PLAYLIST_NAME[this.current!.playlistId]?.toLowerCase() ?? "esta lista"}.`;
      const others = [["Duelo", d.ranks?.duel], ["Dobles", d.ranks?.doubles], ["Estándar", d.ranks?.standard]]
        .filter(([, v]) => v != null).map(([k, v]) => `${k} ${v}`).join(" · ");
      const best = d.rankPlaylist ? `mejor rango ${d.rank} ${d.division ?? ""} en ${d.rankPlaylist}` : `${d.rank} ${d.division ?? ""}`;
      return `${p.name}: ${best} · ${others}${d.smurf ? " · ¿smurf?" : ""}`.replace(/\s{2,}/g, " ");
    }
    // not in the lobby: try it as an Epic name
    try {
      const e = await this.api.mmr(`epic:${q}`);
      const parts = [10, 11, 13].map((pid) => e.ranks.find((r) => r.playlistId === pid)).filter((r) => r != null)
        .map((r) => `${MODE[r.playlistId]} ${rankShort(r.tier)} (${r.mmr})`);
      return parts.length ? `${e.player.name} · ${parts.join(" · ")}` : `${e.player.name} no tiene rangos esta temporada.`;
    } catch (err) {
      logRanksFailure("cmd", err);
      return `No encontré a "${q}" en el lobby ni en Epic.`;
    }
  }

  private lobbyLine() {
    const s = this.current;
    if (!s) return "Todavía no jugué ninguna partida en este directo.";
    const prefix = this.lobby.state ? "" : "Última partida · ";
    const team = (t: number) => s.players.filter((p) => p.team === t)
      .map((p) => p.bot ? `${p.name} (bot)` : `${p.name} ${p.data.rank ?? "…"}${p.data.mmr != null ? ` ${p.data.mmr}` : ""}${p.data.smurf ? " ¿smurf?" : ""}`)
      .join(", ");
    return `${prefix}${s.mode} · AZUL: ${team(0)} | NARANJA: ${team(1)}`;
  }

  private async title(q: string) {
    if (!q) {
      const me = this.current?.players.find((p) => p.id === this.current?.me);
      if (me?.data.title) return `${me.name}: «${me.data.title}»`;
      return "Uso: !title <jugador del lobby>";
    }
    const p = this.findInLobby(q);
    if (p) {
      if (p.data.title === undefined && !p.bot) {
        try { p.data.title = bestTitle((await this.api.titles(p.id)).titles)?.text ?? null; } catch (e) { logRanksFailure("cmd", e); }
      }
      return p.data.title ? `${p.name}: «${p.data.title}»` : `${p.name} no tiene títulos que mostrar.`;
    }
    return `No veo a "${q}" en este lobby.`;
  }

  private song() {
    const n = this.now.current;
    if (!n || !n.playing || !n.title) return "No suena nada ahora mismo.";
    return `Sonando: ${n.artist ? `${n.artist} — ` : ""}${n.title}`;
  }

  private async mmr() {
    if (!this.session.mine.size) await this.session.refreshMine();
    const s = this.session.summary();
    const lists = s.playlists.map((p) => `${MODE[p.playlistId]} ${p.mmr}${p.delta ? ` (${signed(p.delta)})` : ""}`).join(" · ");
    const record = s.matches ? `${s.matches} partidas (${s.wins}V-${s.losses}D), ${signed(s.delta)} MMR` : "sin partidas todavía";
    const last = s.last?.delta != null ? ` · última: ${signed(s.last.delta)}` : "";
    return `Sesión: ${record}${last}${lists ? ` · ${lists}` : ""}`;
  }
}
