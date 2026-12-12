/* Tiny HTTP layer: static overlays and dashboard, a JSON API for the tablet and the PC agent,
   and plain-text chat command replies for Streamer.bot. */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { config } from "./config.ts";
import { warn } from "./log.ts";

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

export type Handler = (req: http.IncomingMessage, url: URL, body: any) => Promise<unknown> | unknown;
interface Route { method: string; pattern: RegExp; handler: Handler; text?: boolean }

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

export class Router {
  private routes: Route[] = [];
  private statics: [prefix: string, dir: string][] = [];

  get(pattern: RegExp, handler: Handler) { this.routes.push({ method: "GET", pattern, handler }); }
  post(pattern: RegExp, handler: Handler) { this.routes.push({ method: "POST", pattern, handler }); }
  del(pattern: RegExp, handler: Handler) { this.routes.push({ method: "DELETE", pattern, handler }); }
  /** plain-text GET, for Streamer.bot's Fetch URL */
  text(pattern: RegExp, handler: Handler) { this.routes.push({ method: "GET", pattern, handler, text: true }); }
  static(prefix: string, dir: string) { this.statics.push([prefix, dir]); }

  server() {
    return http.createServer((req, res) => this.handle(req, res).catch((e) => {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) warn("http", e);
      if (!res.headersSent) res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: e instanceof HttpError ? e.message : "internal error" }));
    }));
  }

  private async handle(req: http.IncomingMessage, res: http.ServerResponse) {
    const url = new URL(req.url ?? "/", "http://hub");
    const method = req.method ?? "GET";

    if (method === "GET" && url.pathname === "/") {
      res.writeHead(302, { location: "/dashboard/" });
      return void res.end();
    }

    for (const route of this.routes) {
      if (route.method !== method) continue;
      const m = route.pattern.exec(url.pathname);
      if (!m) continue;
      if (method !== "GET" && config.token) {
        const given = req.headers["x-hub-token"] ?? url.searchParams.get("token");
        if (given !== config.token) throw new HttpError(401, "token required");
      }
      const body = method === "GET" ? null : await readJson(req);
      (url as any).params = m.groups ?? {};
      const out = await route.handler(req, url, body);
      if (route.text) {
        res.writeHead(200, { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" });
        return void res.end(String(out ?? ""));
      }
      res.writeHead(200, { "content-type": "application/json", "cache-control": "no-store" });
      return void res.end(JSON.stringify(out ?? { ok: true }));
    }

    if (method === "GET") {
      for (const [prefix, dir] of this.statics) {
        if (!url.pathname.startsWith(prefix)) continue;
        let rel = decodeURIComponent(url.pathname.slice(prefix.length));
        if (!rel || rel.endsWith("/")) rel += "index.html";
        const file = path.resolve(dir, rel);
        if (!file.startsWith(path.resolve(dir) + path.sep)) throw new HttpError(403, "forbidden");
        const stat = await fs.promises.stat(file).catch(() => null);
        if (!stat?.isFile()) continue;
        res.writeHead(200, {
          "content-type": MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream",
          "content-length": stat.size,
          "cache-control": /\.(woff2|webp|png)$/.test(file) ? "public, max-age=86400" : "no-cache",
        });
        return void fs.createReadStream(file).pipe(res);
      }
    }
    throw new HttpError(404, "not found");
  }
}

function readJson(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > 1_000_000) { reject(new HttpError(413, "body too large")); req.destroy(); return; }
      chunks.push(c);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(new HttpError(400, "invalid json")); }
    });
    req.on("error", reject);
  });
}
