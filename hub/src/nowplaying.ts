/* What Windows is playing, as reported by the agent on the gaming PC (agent/nowplaying.ps1 reads the
   system media session, so Spotify, YouTube in a browser, any player works, no paid widget). */
import type { Bus } from "./bus.ts";

export interface Track {
  title: string;
  artist: string;
  album: string;
  app: string;
  playing: boolean;
  /** small cover as a data: URL, when the player exposes one */
  art: string | null;
  at: number;
}

export class NowPlaying {
  current: Track | null = null;
  lastSeen = 0;
  private bus: Bus;

  constructor(bus: Bus) {
    this.bus = bus;
    // the agent posts every few seconds; silence means the PC agent stopped
    setInterval(() => {
      if (this.current && Date.now() - this.lastSeen > 30_000) {
        this.current = null;
        this.bus.send("nowplaying", null);
      }
    }, 5000).unref();
  }

  get agentOnline() { return Date.now() - this.lastSeen < 30_000; }

  report(body: Partial<Track>) {
    this.lastSeen = Date.now();
    const art = typeof body.art === "string" && body.art.startsWith("data:image/") && body.art.length < 400_000 ? body.art : null;
    const next: Track = {
      title: String(body.title ?? "").slice(0, 200),
      artist: String(body.artist ?? "").slice(0, 200),
      album: String(body.album ?? "").slice(0, 200),
      app: String(body.app ?? "").slice(0, 100),
      playing: Boolean(body.playing),
      art: art ?? (this.current?.title === body.title ? this.current?.art ?? null : null),
      at: Date.now(),
    };
    const c = this.current;
    const changed = !c || c.title !== next.title || c.artist !== next.artist || c.playing !== next.playing || (next.art && c.art !== next.art);
    this.current = next.title ? next : null;
    if (changed) this.bus.send("nowplaying", this.current);
  }
}
