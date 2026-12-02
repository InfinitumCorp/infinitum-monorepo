/**
 * Cumulus://Cloud Drive — standalone web app.
 * Run: node --experimental-strip-types src/server.ts
 *
 * Serves the Drive web client (public/) and mounts the Cumulus://Cloud Drive API at /v1/*.
 * Sign-in is a Cumulus://ID session; the browser sends the issuer's access token as a
 * Bearer credential, and the API validates it against id.cumuluscloud.app's JWKS.
 *
 *   PORT / CUMULUS_CLOUD_PORT   default 3020
 *   CUMULUS_CLOUD_HOST          bind address, default 127.0.0.1
 *   CUMULUS_CLOUD_DATABASE_URL  required (Postgres metadata)
 *   CUMULUS_CLOUD_DATA_DIR      required (local blob storage), default ./data
 *   CUMULUS_ID_ISSUER           https://id.cumuluscloud.app — when set, Drive keeps no accounts
 *   CUMULUS_CLOUD_MASTER_KEY    base64 32-byte at-rest key (off when unset)
 */
import { mkdirSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CidService, cumulusDomains, readCumulusDomain, upstreamIssuerFromEnv } from "@infinitum/cid";
import { Ledger, MemoryStore, generateSigner } from "@infinitum/firmament";
import {
  DriveRepo,
  DriveService,
  LocalFsBlobStore,
  cidAuth,
  createDriveApp,
  issuerAuth,
  readDriveConfig,
  type DriveAuth,
} from "@infinitum/cloud";
import { MasterKey, migrate, openPool } from "@infinitum/cloud/drive";
import { createStaticHandler } from "./static.ts";

const here = dirname(fileURLToPath(import.meta.url));
const config = readDriveConfig(process.env, { dataDir: join(here, "..", "data") });
if (!config.dataDir) throw new Error("CUMULUS_CLOUD_DATA_DIR is required");
mkdirSync(config.dataDir, { recursive: true });

const pool = openPool(config.databaseUrl);
await migrate(pool);
const master = MasterKey.fromEnv(process.env);
const service = new DriveService({
  repo: new DriveRepo(pool),
  blobs: new LocalFsBlobStore(config.dataDir),
  master,
  maxUploadBytes: config.maxUploadBytes,
  chunkSize: config.chunkSize,
  partSize: config.partSize,
});

const cumulus = readCumulusDomain();
const idOrigin = upstreamIssuerFromEnv(process.env);

let auth: DriveAuth;
if (idOrigin) {
  auth = issuerAuth({ issuer: `${idOrigin}${new URL(cumulusDomains().issuer).pathname}` });
} else {
  // No issuer configured: an in-memory Cumulus://ID signs people in, for local use only.
  const signer = generateSigner();
  const ledger = new Ledger(new MemoryStore(), { authorizedSigners: [signer.publicKey] });
  const cid = new CidService({ ledger, signer, rpId: "localhost", origins: [`http://${config.host}:${config.port}`] });
  auth = cidAuth(cid);
}

const api = createDriveApp({
  service,
  auth,
  rateLimit: config.rateLimit,
  rateWindowMs: config.rateWindowMs,
  publicOrigin: cumulus.cloudOrigin,
  allowedOrigins: cumulus.origins,
});

const serveStatic = createStaticHandler({ root: join(here, "..", "public") });

const timer = setInterval(() => {
  void service.expireUploads().catch(() => console.error("Cumulus://Cloud upload expiry failed"));
}, 60_000);
timer.unref();

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const path = (req.url ?? "/").split("?")[0]!;
  if (path === "/v1" || path.startsWith("/v1/")) {
    await api.handle(req, res);
    return;
  }
  await serveStatic(req, res);
}

createServer((req, res) => void handle(req, res).catch(() => {
  if (!res.headersSent) res.writeHead(500);
  res.end();
})).listen(config.port, config.host, () => {
  console.log(
    `Cumulus://Cloud Drive app on http://${config.host}:${config.port} ` +
      `(public ${cumulus.cloudOrigin}, encryption ${master ? "on" : "off"}, ` +
      `sign-in ${idOrigin ? `Cumulus://ID tokens from ${idOrigin}` : "local CID"})`,
  );
});
