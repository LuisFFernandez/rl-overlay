/* Steam avatars via GetPlayerSummaries (up to 100 ids per call). The key stays on the hub; the avatar
   URLs it returns are public CDN images. Cached for the hub's lifetime. */
import { warn } from "./log.ts";

const cache = new Map<string, string | null>();

/** "Steam|76561198000000000|0" or a bare Steam64 -> Steam64, else null */
export function steam64(id: string): string | null {
  const m = /^(?:steam\|)?(\d{17})(?:\|\d+)?$/i.exec(id.trim());
  return m ? m[1] : null;
}

export async function steamAvatars(key: string, ids: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!key) return out;
  const wanted = new Map<string, string>(); // steam64 -> original id
  for (const id of ids) {
    const s = steam64(id);
    if (!s) continue;
    if (cache.has(s)) { const url = cache.get(s); if (url) out.set(id, url); }
    else wanted.set(s, id);
  }
  if (!wanted.size) return out;
  try {
    const url = new URL("https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/");
    url.searchParams.set("key", key);
    url.searchParams.set("steamids", [...wanted.keys()].slice(0, 100).join(","));
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const players: { steamid: string; avatarfull?: string }[] = (await res.json())?.response?.players ?? [];
    for (const s of wanted.keys()) cache.set(s, null);
    for (const p of players) {
      // the grey "?" default avatar is no portrait: leave those to the designed fallback
      if (!p.avatarfull || p.avatarfull.includes("fef49e7fa7e1997310d705b2a6158ff8dc1cdfeb")) continue;
      cache.set(p.steamid, p.avatarfull);
      const id = wanted.get(p.steamid);
      if (id) out.set(id, p.avatarfull);
    }
  } catch (e) {
    warn("steam", "avatars failed:", (e as Error).message);
  }
  return out;
}
