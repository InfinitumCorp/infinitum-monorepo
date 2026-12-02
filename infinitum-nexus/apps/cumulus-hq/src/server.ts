/**
 * Cumulus://Headquarters — suite launcher.
 * Run: node --experimental-strip-types src/server.ts
 *
 * Serves the static launcher (public/). Sign-in is Cumulus://ID (the drop-in button).
 * Each app card links to the canonical product; this process holds no data of its own.
 *
 *   PORT   default 3030
 */
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createStaticHandler } from "./static.ts";

const here = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 3030);
const host = process.env.HOST ?? "127.0.0.1";
const serveStatic = createStaticHandler({ root: join(here, "..", "public") });

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  await serveStatic(req, res);
}

createServer((req, res) => void handle(req, res).catch(() => {
  if (!res.headersSent) res.writeHead(500);
  res.end();
})).listen(port, host, () => {
  console.log(`Cumulus://Headquarters on http://${host}:${port}`);
});
