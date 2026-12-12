/* Everything the hub reads from the environment. Secrets (ranks API key, Steam key, OBS password)
   live only here, on the hub: overlays and the tablet never see them. */
import path from "node:path";

const env = (name: string, fallback = "") => process.env[name]?.trim() || fallback;
const num = (name: string, fallback: number) => {
  const value = Number(env(name));
  return Number.isFinite(value) && value > 0 ? value : fallback;
};

const root = path.resolve(import.meta.dirname, "..", "..");

export const config = {
  port: num("PORT", 8787),
  /** optional shared secret for write endpoints (dashboard, now-playing agent); empty = LAN-open */
  token: env("HUB_TOKEN"),

  /** Rocket League Stats API (TCP) on the gaming PC */
  statsHost: env("RL_STATS_HOST", "127.0.0.1"),
  statsPort: num("RL_STATS_PORT", 49123),

  /** the streamer's own PsyNet id, e.g. Steam|76561198000000000|0; RL_ME_NAME is a fallback match */
  meId: env("RL_ME_ID"),
  meName: env("RL_ME_NAME"),

  ranksUrl: env("RANKS_API_URL"),
  ranksKey: env("RANKS_API_KEY"),
  steamKey: env("STEAM_API_KEY"),

  /** Twitch channel whose chat the training overlay shows (read anonymously); bots = accounts shown as the
      channel's own replies (Streamer.bot's bot account, if it posts under its own name) */
  twitchChannel: env("TWITCH_CHANNEL", "pardo0101"),
  twitchBots: env("TWITCH_BOTS").split(",").map((s) => s.trim()).filter(Boolean),

  /** OBS websocket (v5) on the streaming PC; empty URL = scene switching off */
  obsUrl: env("OBS_URL"),
  obsPassword: env("OBS_PASSWORD"),

  dataDir: path.resolve(env("DATA_DIR", path.join(root, "hub", "data"))),
  overlayDir: path.resolve(env("OVERLAY_DIR", path.join(root, "overlay"))),
  dashboardDir: path.resolve(env("DASHBOARD_DIR", path.join(root, "dashboard"))),
};

export type Config = typeof config;
