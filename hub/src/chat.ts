/* Twitch chat for the training-scene overlay. Read-only: joins the channel anonymously over Twitch's IRC
   WebSocket (no token, nothing to leak) and relays messages, deletions, timeouts and clears to the bus. */
import type { Bus } from "./bus.ts";
import { log, warn } from "./log.ts";

const URL = "wss://irc-ws.chat.twitch.tv:443";
const KEEP = 40;

export type ChatPart = { t: string } | { e: string; alt: string };
export type ChatLine = {
  id: string; user: string; name: string; color: string | null;
  role: "broadcaster" | "mod" | "vip" | "sub" | null;
  bot: boolean; command: boolean; parts: ChatPart[]; at: number;
};

const unescapeTag = (v: string) =>
  v.replace(/\\(.)/g, (_, c: string) => ({ s: " ", ":": ";", "\\": "\\", r: "\r", n: "\n" } as Record<string, string>)[c] ?? c);

export function parseIrc(raw: string) {
  let rest = raw;
  const tags: Record<string, string> = {};
  if (rest.startsWith("@")) {
    const sp = rest.indexOf(" ");
    for (const kv of rest.slice(1, sp).split(";")) {
      const eq = kv.indexOf("=");
      tags[eq < 0 ? kv : kv.slice(0, eq)] = eq < 0 ? "" : unescapeTag(kv.slice(eq + 1));
    }
    rest = rest.slice(sp + 1);
  }
  let prefix = "";
  if (rest.startsWith(":")) {
    const sp = rest.indexOf(" ");
    prefix = rest.slice(1, sp);
    rest = rest.slice(sp + 1);
  }
  const colon = rest.indexOf(" :");
  const trailing = colon >= 0 ? rest.slice(colon + 2) : null;
  const [command = "", ...params] = (colon >= 0 ? rest.slice(0, colon) : rest).split(" ").filter(Boolean);
  return { tags, prefix, command, params, trailing };
}

/** split a message into text and emote parts; Twitch emote ranges count Unicode code points */
export function splitEmotes(text: string, emotes: string): ChatPart[] {
  const chars = Array.from(text);
  const ranges: { id: string; from: number; to: number }[] = [];
  for (const group of emotes ? emotes.split("/") : []) {
    const [id, spans] = group.split(":");
    for (const span of spans?.split(",") ?? []) {
      const [from, to] = span.split("-").map(Number);
      if (id && Number.isInteger(from) && Number.isInteger(to)) ranges.push({ id, from, to });
    }
  }
  ranges.sort((a, b) => a.from - b.from);
  const parts: ChatPart[] = [];
  let at = 0;
  for (const r of ranges) {
    if (r.from < at) continue;
    if (r.from > at) parts.push({ t: chars.slice(at, r.from).join("") });
    parts.push({ e: r.id, alt: chars.slice(r.from, r.to + 1).join("") });
    at = r.to + 1;
  }
  if (at < chars.length) parts.push({ t: chars.slice(at).join("") });
  return parts;
}

export class Chat {
  lines: ChatLine[] = [];
  connected = false;
  private ws: WebSocket | null = null;
  private bus: Bus;
  private channel: string;
  private bots: Set<string>;
  private onStatus: () => void;

  constructor(opts: { bus: Bus; channel: string; bots: string[]; onStatus: () => void }) {
    this.bus = opts.bus;
    this.channel = opts.channel.toLowerCase().replace(/^#/, "");
    this.bots = new Set(opts.bots.map((b) => b.toLowerCase()));
    this.onStatus = opts.onStatus;
    if (this.channel) this.connect();
  }

  get enabled() { return Boolean(this.channel); }

  private connect() {
    const ws = new WebSocket(URL);
    this.ws = ws;
    ws.onopen = () => {
      ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      ws.send(`NICK justinfan${10000 + Math.floor(Math.random() * 80000)}`);
      ws.send(`JOIN #${this.channel}`);
    };
    ws.onmessage = (ev) => {
      for (const line of String(ev.data).split("\r\n")) if (line) this.handle(line);
    };
    ws.onclose = () => {
      if (this.connected) warn("chat", "disconnected, retrying");
      this.connected = false;
      this.onStatus();
      setTimeout(() => this.connect(), 5000).unref();
    };
    ws.onerror = () => { /* onclose follows */ };
  }

  private handle(raw: string) {
    const m = parseIrc(raw);
    switch (m.command) {
      case "PING": return this.ws?.send(`PONG :${m.trailing ?? "tmi.twitch.tv"}`);
      case "RECONNECT": return this.ws?.close();
      case "ROOMSTATE":
        if (!this.connected) { this.connected = true; log("chat", `joined #${this.channel}`); this.onStatus(); }
        return;
      case "PRIVMSG": {
        let text = m.trailing ?? "";
        const action = /^\u0001ACTION (.*)\u0001$/.exec(text);
        if (action) text = action[1];
        const user = m.prefix.split("!")[0];
        const badges = m.tags.badges ?? "";
        const role = badges.includes("broadcaster/") ? "broadcaster"
          : badges.includes("moderator/") ? "mod"
          : badges.includes("vip/") ? "vip"
          : badges.includes("subscriber/") || badges.includes("founder/") ? "sub" : null;
        const line: ChatLine = {
          id: m.tags.id || `${Date.now()}-${Math.random()}`,
          user, name: m.tags["display-name"] || user,
          color: /^#[0-9a-f]{6}$/i.test(m.tags.color ?? "") ? m.tags.color : null,
          role, bot: this.bots.has(user), command: text.startsWith("!"),
          parts: splitEmotes(text, m.tags.emotes ?? ""),
          at: Number(m.tags["tmi-sent-ts"]) || Date.now(),
        };
        this.lines.push(line);
        if (this.lines.length > KEEP) this.lines.splice(0, this.lines.length - KEEP);
        return this.bus.send("chat.message", line);
      }
      case "CLEARMSG": {
        const id = m.tags["target-msg-id"];
        if (!id) return;
        this.lines = this.lines.filter((l) => l.id !== id);
        return this.bus.send("chat.delete", { id });
      }
      case "CLEARCHAT": {
        const user = m.trailing?.toLowerCase();
        this.lines = user ? this.lines.filter((l) => l.user !== user) : [];
        return this.bus.send(user ? "chat.purge" : "chat.clear", { user: user ?? null });
      }
    }
  }
}
