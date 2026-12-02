import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";

/** Media types for the static assets a Cumulus://Cloud Drive page is built from. */
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".webmanifest": "application/manifest+json",
};

export function contentType(path: string): string {
  return TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
}

/**
 * Resolves a URL path to a file inside `root`, or null when it escapes the
 * directory. A leading slash, `..`, encoded dots and absolute Windows paths all
 * resolve back to `root` or are rejected, so a request can never read outside it.
 */
export function safeResolve(root: string, urlPath: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(urlPath.split("?")[0]!.split("#")[0]!);
  } catch {
    return null;
  }
  if (decoded.includes("\0")) return null;
  const rel = normalize(decoded).replace(/^(\.\.(\/|\\|$))+/, "").replace(/^[/\\]+/, "");
  const base = resolve(root);
  const full = resolve(base, rel);
  if (full !== base && !full.startsWith(base + sep)) return null;
  return full;
}

/** Content-Security-Policy for Drive pages. connect-src adds only Amplitude per Infinitum rule. */
export function driveCsp(extraConnect: readonly string[] = []): string {
  const connect = ["'self'", "https://api2.amplitude.com", "https://api.amplitude.com", ...extraConnect];
  return [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "font-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self'",
    `connect-src ${connect.join(" ")}`,
  ].join("; ");
}

function securityHeaders(res: ServerResponse, type: string, csp: string, immutable: boolean): void {
  res.setHeader("Content-Type", type);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Security-Policy", csp);
  if (type.startsWith("text/html")) res.setHeader("Cache-Control", "no-cache");
  else if (immutable) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  else res.setHeader("Cache-Control", "no-cache");
}

export interface StaticOptions {
  root: string;
  /** Extra connect-src origins beyond self + Amplitude. */
  connectSrc?: readonly string[];
  /** SPA fallback document, relative to root. Default index.html. */
  spaDocument?: string;
}

/**
 * Serves files from `root`. Returns true when it answered the request.
 * A GET for a path with no file extension (an SPA route) falls back to the
 * index document so the hash-routed Drive client boots on any deep link.
 * Returns false only when the method is not GET/HEAD, so the caller 404s.
 */
export function createStaticHandler(opts: StaticOptions) {
  const root = resolve(opts.root);
  const csp = driveCsp(opts.connectSrc ?? []);
  const spaDoc = opts.spaDocument ?? "index.html";

  async function tryFile(res: ServerResponse, full: string, immutable: boolean, headOnly: boolean): Promise<boolean> {
    let info;
    try {
      info = await stat(full);
    } catch {
      return false;
    }
    if (!info.isFile()) return false;
    securityHeaders(res, contentType(full), csp, immutable);
    res.setHeader("Content-Length", String(info.size));
    if (headOnly) {
      res.writeHead(200);
      res.end();
      return true;
    }
    res.writeHead(200);
    const stream = createReadStream(full);
    stream.on("error", () => res.destroy());
    res.on("close", () => stream.destroy());
    stream.pipe(res);
    return true;
  }

  return async function handle(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    if (req.method !== "GET" && req.method !== "HEAD") return false;
    const head = req.method === "HEAD";
    const path = (req.url ?? "/").split("?")[0]!;
    const resolved = safeResolve(root, path === "/" ? "/index.html" : path);
    if (resolved === null) {
      securityHeaders(res, "text/plain; charset=utf-8", csp, false);
      res.writeHead(400);
      res.end(head ? undefined : "Bad request");
      return true;
    }
    // Hashed asset dirs are safe to cache for a year; HTML and the SPA shell are not.
    const immutable = /\.(?:js|mjs|css|woff2?|png|jpe?g|webp|svg|ico)$/.test(resolved) && !resolved.endsWith("index.html");
    if (await tryFile(res, resolved, immutable, head)) return true;
    // SPA fallback: a route without a file extension renders the shell.
    if (!extname(path)) {
      const fallback = safeResolve(root, "/" + spaDoc);
      if (fallback && (await tryFile(res, fallback, false, head))) return true;
    }
    securityHeaders(res, "text/plain; charset=utf-8", csp, false);
    res.writeHead(404);
    res.end(head ? undefined : "Not found");
    return true;
  };
}
