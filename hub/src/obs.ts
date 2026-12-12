/* OBS scene switching over obs-websocket v5. Reconnects quietly; a missing scene name is logged once. */
import { OBSWebSocket } from "obs-websocket-js";
import { log, warn } from "./log.ts";

export class Obs {
  connected = false;
  private obs = new OBSWebSocket();
  private url: string;
  private password: string;
  private warned = new Set<string>();

  constructor(url: string, password: string) {
    this.url = url;
    this.password = password;
    this.obs.on("ConnectionClosed", () => {
      if (this.connected) log("obs", "disconnected");
      this.connected = false;
      setTimeout(() => this.connect(), 5000);
    });
  }

  get enabled() { return Boolean(this.url); }

  start() { if (this.enabled) this.connect(); }

  private async connect() {
    try {
      await this.obs.connect(this.url, this.password || undefined, { rpcVersion: 1 });
      this.connected = true;
      log("obs", `connected to ${this.url}`);
    } catch {
      // ConnectionClosed fires too and schedules the retry
    }
  }

  async scenes(): Promise<string[]> {
    if (!this.connected) return [];
    const { scenes } = await this.obs.call("GetSceneList");
    return scenes.map((s) => String(s.sceneName));
  }

  async setScene(name: string) {
    if (!this.connected || !name) return false;
    try {
      const { currentProgramSceneName } = await this.obs.call("GetCurrentProgramScene");
      if (currentProgramSceneName !== name) await this.obs.call("SetCurrentProgramScene", { sceneName: name });
      return true;
    } catch (e) {
      if (!this.warned.has(name)) warn("obs", `cannot switch to "${name}":`, (e as Error).message);
      this.warned.add(name);
      return false;
    }
  }
}
