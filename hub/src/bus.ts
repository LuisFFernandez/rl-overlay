/* WebSocket fan-out to overlays and the dashboard. Every message is {t, d}. A client that connects
   (or an OBS source that reloads) first gets a snapshot, so it can rebuild without replaying. */
import type http from "node:http";
import { WebSocketServer, WebSocket } from "ws";
import { log } from "./log.ts";

export type Snapshot = () => Record<string, unknown>;

export class Bus {
  private wss: WebSocketServer;
  private snapshot: Snapshot;
  /** other websocket paths on the same server (the PC keys agent) */
  private routes = new Map<string, WebSocketServer>();
  onClientMessage: (msg: { t: string; d?: any }) => void = () => {};

  constructor(server: http.Server, snapshot: Snapshot) {
    this.snapshot = snapshot;
    this.wss = new WebSocketServer({ noServer: true });
    server.on("upgrade", (req, socket, head) => {
      const path = new URL(req.url ?? "/", "http://hub").pathname;
      const target = path === "/ws" ? this.wss : this.routes.get(path);
      if (!target) return void socket.destroy();
      target.handleUpgrade(req, socket, head, (ws) => target.emit("connection", ws, req));
    });
    this.wss.on("connection", (ws) => {
      ws.send(JSON.stringify({ t: "snapshot", d: this.snapshot() }));
      ws.on("message", (raw) => {
        try { this.onClientMessage(JSON.parse(String(raw))); } catch { /* ignore */ }
      });
    });
    log("bus", "websocket on /ws");
  }

  get clients() { return this.wss.clients.size; }

  /** a websocket endpoint of its own, kept off the overlay fan-out */
  route(path: string) {
    const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
    this.routes.set(path, wss);
    return wss;
  }

  send(t: string, d: unknown = null) {
    const payload = JSON.stringify({ t, d });
    for (const ws of this.wss.clients) if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  }
}
