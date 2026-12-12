/* Rocket League Stats API client: a plain TCP socket (default 49123) carrying a continuous stream of
   JSON objects {Event, Data}. Data may be an object or an escaped JSON string. Reconnects forever. */
import net from "node:net";
import { EventEmitter } from "node:events";
import { log } from "./log.ts";

export interface StatsMessage {
  event: string;
  data: Record<string, any>;
}

export class StatsClient extends EventEmitter {
  connected = false;
  private socket: net.Socket | null = null;
  private buffer = "";
  private retry: NodeJS.Timeout | null = null;
  private host: string;
  private port: number;

  constructor(host: string, port: number) {
    super();
    this.host = host;
    this.port = port;
  }

  start() {
    this.connect();
  }

  private connect() {
    this.retry = null;
    const socket = net.connect(this.port, this.host);
    this.socket = socket;
    socket.setEncoding("utf8");
    socket.on("connect", () => {
      this.connected = true;
      this.buffer = "";
      log("stats", `connected to ${this.host}:${this.port}`);
      this.emit("status", true);
    });
    socket.on("data", (chunk: string) => {
      this.buffer += chunk;
      this.drain();
    });
    socket.on("error", () => {});
    socket.on("close", () => {
      if (this.connected) {
        log("stats", "disconnected");
        this.emit("status", false);
      }
      this.connected = false;
      this.socket = null;
      this.retry ??= setTimeout(() => this.connect(), 3000);
    });
  }

  /** Pull every complete top-level JSON object out of the buffer (brace depth, string-aware). */
  private drain() {
    for (;;) {
      const start = this.buffer.indexOf("{");
      if (start === -1) { this.buffer = ""; return; }
      if (start > 0) this.buffer = this.buffer.slice(start);
      let depth = 0, inString = false, escaped = false, end = -1;
      for (let i = 0; i < this.buffer.length; i++) {
        const c = this.buffer[i];
        if (escaped) { escaped = false; continue; }
        if (c === "\\") { escaped = true; continue; }
        if (c === '"') { inString = !inString; continue; }
        if (inString) continue;
        if (c === "{") depth++;
        else if (c === "}" && --depth === 0) { end = i + 1; break; }
      }
      if (end === -1) {
        if (this.buffer.length > 4_000_000) this.buffer = ""; // never grow without bound on garbage
        return;
      }
      const raw = this.buffer.slice(0, end);
      this.buffer = this.buffer.slice(end);
      try {
        const msg = JSON.parse(raw);
        const event = String(msg.Event ?? msg.event ?? "");
        let data = msg.Data ?? msg.data ?? {};
        if (typeof data === "string") data = data ? JSON.parse(data) : {};
        if (event) this.emit("message", { event, data } satisfies StatsMessage);
      } catch {
        // a malformed packet is skipped; the stream continues
      }
    }
  }
}
