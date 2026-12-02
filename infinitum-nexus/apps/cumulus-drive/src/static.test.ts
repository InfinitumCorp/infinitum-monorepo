import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { contentType, createStaticHandler, driveCsp, safeResolve } from "./static.ts";

function fixture(): string {
  const root = mkdtempSync(join(tmpdir(), "cumulus-drive-"));
  writeFileSync(join(root, "index.html"), "<!doctype html><title>Drive</title>");
  writeFileSync(join(root, "app.js"), "export const x = 1;");
  mkdirSync(join(root, "id"));
  writeFileSync(join(root, "id", "button.js"), "// button");
  return root;
}

/** A fake request/response pair that captures what the handler wrote. */
function exchange(method: string, url: string) {
  const headers: Record<string, string> = {};
  const chunks: Buffer[] = [];
  let statusCode = 0;
  const res = {
    headersSent: false,
    setHeader(k: string, v: string | number) {
      headers[k.toLowerCase()] = String(v);
    },
    getHeader(k: string) {
      return headers[k.toLowerCase()];
    },
    writeHead(code: number) {
      statusCode = code;
      this.headersSent = true;
    },
    write(chunk: unknown) {
      if (chunk != null) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    },
    end(body?: unknown) {
      if (body != null) chunks.push(Buffer.isBuffer(body) ? body : Buffer.from(String(body)));
      (res as { finished?: boolean }).finished = true;
    },
    on() {},
    destroy() {},
    once() {},
    emit() {},
  };
  const req = { method, url, headers: {}, on() {}, resume() {} };
  const done = new Promise<void>((resolveDone) => {
    const timer = setInterval(() => {
      if ((res as { finished?: boolean }).finished) {
        clearInterval(timer);
        resolveDone();
      }
    }, 2);
    timer.unref?.();
  });
  return {
    req: req as unknown as import("node:http").IncomingMessage,
    res: res as unknown as import("node:http").ServerResponse,
    status: () => statusCode,
    header: (k: string) => headers[k.toLowerCase()],
    body: () => Buffer.concat(chunks).toString("utf8"),
    done,
  };
}

test("contentType maps known extensions and defaults to octet-stream", () => {
  assert.equal(contentType("app.js"), "text/javascript; charset=utf-8");
  assert.equal(contentType("x.css"), "text/css; charset=utf-8");
  assert.equal(contentType("i.svg"), "image/svg+xml");
  assert.equal(contentType("page.html"), "text/html; charset=utf-8");
  assert.equal(contentType("mystery.bin"), "application/octet-stream");
});

test("safeResolve keeps paths inside root and rejects traversal", () => {
  const root = "/srv/app/public";
  const base = resolve(root);
  assert.ok(safeResolve(root, "/app.js")?.endsWith(join("public", "app.js")));
  assert.ok(safeResolve(root, "/id/button.js")?.includes(join("public", "id")));
  // Traversal attempts collapse back into the resolved root rather than escaping it.
  const escaped = safeResolve(root, "/../../etc/passwd");
  assert.ok(escaped === null || escaped.startsWith(base));
  assert.equal(safeResolve(root, "/%2e%2e/%2e%2e/secret"), safeResolve(root, "/secret"));
  assert.equal(safeResolve(root, "/a\0b"), null);
});

test("driveCsp allows only self and Amplitude on connect-src", () => {
  const csp = driveCsp();
  assert.match(csp, /connect-src 'self' https:\/\/api2\.amplitude\.com https:\/\/api\.amplitude\.com/);
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.doesNotMatch(csp, /unsafe-eval/);
});

test("serves an existing file with security headers", async () => {
  const serve = createStaticHandler({ root: fixture() });
  const x = exchange("GET", "/app.js");
  assert.equal(await serve(x.req, x.res), true);
  await x.done;
  assert.equal(x.status(), 200);
  assert.equal(x.header("content-type"), "text/javascript; charset=utf-8");
  assert.equal(x.header("x-content-type-options"), "nosniff");
  assert.match(x.header("content-security-policy") ?? "", /amplitude\.com/);
  assert.equal(x.body(), "export const x = 1;");
});

test("root path serves index.html", async () => {
  const serve = createStaticHandler({ root: fixture() });
  const x = exchange("GET", "/");
  await serve(x.req, x.res);
  await x.done;
  assert.equal(x.status(), 200);
  assert.match(x.body(), /<title>Drive<\/title>/);
});

test("extensionless route falls back to the SPA shell", async () => {
  const serve = createStaticHandler({ root: fixture() });
  const x = exchange("GET", "/folder/abc123");
  await serve(x.req, x.res);
  await x.done;
  assert.equal(x.status(), 200);
  assert.equal(x.header("content-type"), "text/html; charset=utf-8");
});

test("missing asset with an extension is a 404", async () => {
  const serve = createStaticHandler({ root: fixture() });
  const x = exchange("GET", "/missing.js");
  await serve(x.req, x.res);
  await x.done;
  assert.equal(x.status(), 404);
});

test("non-GET/HEAD methods are declined for the caller to handle", async () => {
  const serve = createStaticHandler({ root: fixture() });
  const x = exchange("POST", "/app.js");
  assert.equal(await serve(x.req, x.res), false);
});
