/* WebSocket fan-out to overlays and the dashboard. Every message is {t, d}. A client that connects
   (or an OBS source that reloads) first gets a snapshot, so it can rebuild without replaying. */
import type http from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { log } from "./log.ts";

export type Snapshot = () => Record<string, unknown>;

export class Bus {
  private wss: WebSocketServer;
  private snapshot: Snapshot;
  onClientMessage: (msg: { t: string; d?: any }) => void = () => {};

  constructor(server: http.Server, snapshot: Snapshot) {
    this.snapshot = snapshot;
    this.wss = new WebSocketServer({ server, path: "/ws" });
    this.wss.on("connection", (ws) => {
      ws.send(JSON.stringify({ t: "snapshot", d: this.snapshot() }));
      ws.on("message", (raw) => {
        try { this.onClientMessage(JSON.parse(String(raw))); } catch { /* ignore */ }
      });
    });
    log("bus", "websocket on /ws");
  }

  get clients() { return this.wss.clients.size; }

  send(t: string, d: unknown = null) {
    const payload = JSON.stringify({ t, d });
    for (const ws of this.wss.clients) if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  }
}
