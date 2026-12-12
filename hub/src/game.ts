/* Reads the Stats API stream and decides what is going on: menu, training or a real match.
   A match only counts when the streamer is IN it and a human sits on the other team, so free play,
   training packs, bot games and watching saved replays (streamer not among the players) never
   start a lobby or a match record. Scene changes must hold for a few seconds before they apply. */
import { EventEmitter } from "node:events";
import type { StatsMessage } from "./stats.ts";
import { steam64 } from "./steam.ts";

export type Scene = "menu" | "training" | "match";

export interface Player {
  id: string;
  name: string;
  team: number;
  shortcut: number;
  bot: boolean;
  goals: number;
}

export interface Match {
  guid: string;
  playlistId: number | null;
  players: Map<string, Player>;
  myId: string;
  myTeam: number;
  startedAt: number;
  ended: boolean;
  winnerTeam: number | null;
  /** last scoreboard seen for the streamer (goals etc.), from UpdateState */
  myGoals: number;
}

const isBot = (id: string) => !id || /^unknown\|/i.test(id) || /^0$/.test(id) || id.split("|")[1] === "0";

export class Game extends EventEmitter {
  scene: Scene = "menu";
  rawScene: Scene = "menu";
  match: Match | null = null;
  private pending: Scene = "menu";
  private pendingSince = Date.now();
  private lastUpdate = 0;
  private holdMs: () => number;
  private meId: string;
  private meName: string;
  private rosterTimer: NodeJS.Timeout | null = null;

  constructor(opts: { meId: string; meName: string; holdMs: () => number }) {
    super();
    this.meId = opts.meId.toLowerCase();
    this.meName = opts.meName.toLowerCase();
    this.holdMs = opts.holdMs;
    setInterval(() => this.tick(), 500).unref();
  }

  isMe(p: { PrimaryId?: string; Name?: string }) {
    const id = String(p.PrimaryId ?? "").toLowerCase();
    if (this.meId) {
      if (id === this.meId) return true;
      const a = steam64(id), b = steam64(this.meId);
      if (a && b && a === b) return true;
      // splitscreen guests share the platform id with another index; the owner is index 0
      if (id && this.meId.split("|").slice(0, 2).join("|") === id.split("|").slice(0, 2).join("|") && id.endsWith("|0")) return true;
    }
    return Boolean(this.meName) && String(p.Name ?? "").toLowerCase() === this.meName;
  }

  handle({ event, data }: StatsMessage) {
    switch (event) {
      case "UpdateState": return this.onUpdate(data);
      case "MatchEnded": {
        if (this.match && !this.match.ended) {
          this.match.ended = true;
          const w = Number(data.WinnerTeamNum);
          this.match.winnerTeam = Number.isInteger(w) && w >= 0 ? w : null;
          this.emit("ended", this.match);
        }
        return;
      }
      case "MatchDestroyed": {
        if (this.match) {
          if (!this.match.ended) this.emit("left", this.match);
          this.endMatch();
        }
        return;
      }
      case "RoundStarted": return void this.emit("kickoff");
      case "GoalScored": {
        if (!this.match) return;
        const scorer = data.Scorer ?? {};
        this.emit("goal", {
          scorer: String(scorer.Name ?? ""),
          team: Number(scorer.TeamNum ?? -1),
          mine: this.isShortcutMe(scorer.Shortcut, scorer.Name),
          speed: Number(data.GoalSpeed ?? 0),
          assister: data.Assister?.Name ? String(data.Assister.Name) : null,
        });
        return;
      }
      case "StatfeedEvent": {
        if (!this.match) return;
        const main = data.MainTarget ?? {};
        this.emit("statfeed", {
          name: String(data.EventName ?? data.Type ?? ""),
          type: String(data.Type ?? ""),
          player: String(main.Name ?? ""),
          team: Number(main.TeamNum ?? -1),
          mine: this.isShortcutMe(main.Shortcut, main.Name),
          ally: Number(main.TeamNum ?? -1) === this.myTeam(),
          secondary: data.SecondaryTarget?.Name ? String(data.SecondaryTarget.Name) : null,
        });
        return;
      }
    }
  }

  private myTeam() {
    return this.match?.players.get(this.match.myId)?.team ?? -2;
  }

  private isShortcutMe(shortcut: unknown, name: unknown) {
    if (!this.match) return false;
    const me = this.match.players.get(this.match.myId);
    if (!me) return false;
    if (shortcut != null && Number(shortcut) === me.shortcut) return true;
    return String(name ?? "") === me.name;
  }

  private onUpdate(data: Record<string, any>) {
    this.lastUpdate = Date.now();
    const raw: any[] = Array.isArray(data.Players) ? data.Players : [];
    const me = raw.find((p) => this.isMe(p));
    if (!me) { this.rawScene = "menu"; return; } // spectating, replay viewer, or no players yet
    const myTeam = Number(me.TeamNum);
    const humansAcross = raw.filter((p) => Number(p.TeamNum) !== myTeam && !isBot(String(p.PrimaryId ?? ""))).length;
    this.rawScene = humansAcross > 0 ? "match" : "training";
    if (this.rawScene !== "match") return;

    const guid = String(data.MatchGuid ?? "");
    if (this.match && guid && this.match.guid && guid !== this.match.guid) this.endMatch();
    const playlist = Number(data.Game?.PlaylistId);
    if (!this.match) {
      this.match = {
        guid, playlistId: Number.isInteger(playlist) && playlist > 0 ? playlist : null,
        players: new Map(), myId: String(me.PrimaryId), myTeam, startedAt: Date.now(),
        ended: false, winnerTeam: null, myGoals: 0,
      };
      // give the lobby a moment to fill before the intro deals the cards
      this.rosterTimer = setTimeout(() => { if (this.match) this.emit("lobby", this.match); }, 1500);
    }
    const m = this.match;
    m.myTeam = myTeam;
    if (!m.playlistId && Number.isInteger(playlist) && playlist > 0) m.playlistId = playlist;
    for (const p of raw) {
      const id = String(p.PrimaryId ?? "") || `bot:${p.Name}`;
      const known = m.players.get(id);
      const player: Player = {
        id, name: String(p.Name ?? "?"), team: Number(p.TeamNum), shortcut: Number(p.Shortcut ?? -1),
        bot: isBot(String(p.PrimaryId ?? "")), goals: Number(p.Goals ?? 0),
      };
      m.players.set(id, player);
      if (!known && !this.rosterTimer) this.emit("join", m, player);
      if (id === m.myId) m.myGoals = player.goals;
    }
  }

  private endMatch() {
    if (this.rosterTimer) clearTimeout(this.rosterTimer);
    this.rosterTimer = null;
    this.match = null;
    this.emit("cleared");
  }

  /** manual override from the tablet; auto mode resumes on the next real change */
  force(scene: Scene) {
    this.scene = scene;
    this.pending = scene;
    this.emit("scene", scene, true);
  }

  private tick() {
    if (this.rosterTimer && this.match && Date.now() - this.match.startedAt > 1500) this.rosterTimer = null;
    if (Date.now() - this.lastUpdate > 5000) {
      this.rawScene = "menu";
      // Stats API went quiet mid-match (crash, alt-F4): treat as leaving
      if (this.match && Date.now() - this.lastUpdate > 20_000) {
        if (!this.match.ended) this.emit("left", this.match);
        this.endMatch();
      }
    }
    if (this.rawScene !== this.pending) { this.pending = this.rawScene; this.pendingSince = Date.now(); }
    if (this.pending !== this.scene && Date.now() - this.pendingSince >= this.holdMs()) {
      this.scene = this.pending;
      this.emit("scene", this.scene, false);
    }
  }
}
