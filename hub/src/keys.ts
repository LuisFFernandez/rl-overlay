/* Keyboard and mouse state from the PC agent (agent/keys.ps1), for the keys overlay. The agent holds a
   websocket on /agent/keys and sends the held inputs ("W,Space,MouseLeft") on every change and every 2 s.
   Only inputs bound to a game action are passed on: anything else the agent sees never leaves the hub. */
import type http from "node:http";
import type { Bus } from "./bus.ts";
import { config } from "./config.ts";
import { log } from "./log.ts";
import type { Settings } from "./store.ts";

export class Keys {
  down: string[] = [];
  private agents = 0;
  private bus: Bus;
  private settings: () => Settings;
  private onStatus: () => void;

  constructor(opts: { bus: Bus; settings: () => Settings; onStatus: () => void }) {
    this.bus = opts.bus;
    this.settings = opts.settings;
    this.onStatus = opts.onStatus;
    this.bus.route("/agent/keys").on("connection", (ws, req: http.IncomingMessage) => {
      const token = new URL(req.url ?? "/", "http://hub").searchParams.get("token") ?? "";
      if (config.token && token !== config.token) return ws.close(4401, "token required");
      this.agents++;
      log("keys", "agent connected");
      this.onStatus();
      let quiet = setTimeout(() => ws.terminate(), 6000);
      ws.on("message", (raw) => {
        clearTimeout(quiet);
        quiet = setTimeout(() => ws.terminate(), 6000); // the agent beats every 2 s
        this.report(String(raw));
      });
      ws.on("close", () => {
        clearTimeout(quiet);
        this.agents--;
        log("keys", "agent disconnected");
        if (!this.agents) this.report("");
        this.onStatus();
      });
    });
  }

  get online() { return this.agents > 0; }

  /** every input bound to some action */
  private bound() {
    return new Set(Object.values(this.settings().keys.binds).flat());
  }

  private report(raw: string) {
    const bound = this.bound();
    const next = raw.split(",").map((s) => s.trim()).filter((s) => /^[A-Za-z0-9]{1,16}$/.test(s) && bound.has(s)).slice(0, 32).sort();
    if (next.join() === this.down.join()) return;
    this.down = next;
    this.bus.send("keys", { down: next });
  }

  state() {
    return { online: this.online, down: this.down };
  }
}
