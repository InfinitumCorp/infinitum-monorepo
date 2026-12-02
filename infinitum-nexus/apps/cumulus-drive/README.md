# Cumulus://Cloud Drive — web app

A standalone web client for **Cumulus://Cloud Drive**: private file storage for every
Cumulus://ID. It serves the web UI and mounts the Drive API (`@infinitum/cloud`) at
`/v1/*`. Sign-in is **Cumulus://ID** — the browser sends the issuer's access token as a
Bearer credential and the API validates it against `id.cumuluscloud.app`'s JWKS, so Drive
keeps no accounts of its own.

Until now Drive's UI only existed embedded inside Cumulus://Mail; this is the first
standalone Drive product app.

## Run

```
# Postgres for metadata + a data dir for blobs are required.
export CUMULUS_CLOUD_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/cloud
export CUMULUS_CLOUD_DATA_DIR=./data
export CUMULUS_ID_ISSUER=https://id.cumuluscloud.app   # omit for a local in-memory CID
node --experimental-strip-types src/server.ts          # http://127.0.0.1:3020
```

Key environment variables (see `packages/cloud` for the full list):

| Variable | Purpose |
| --- | --- |
| `CUMULUS_CLOUD_DATABASE_URL` | Postgres connection (required) |
| `CUMULUS_CLOUD_DATA_DIR` | Local blob storage directory (required) |
| `CUMULUS_ID_ISSUER` | Cumulus://ID issuer origin; when set, Drive validates issuer tokens |
| `CUMULUS_CLOUD_MASTER_KEY` | base64 32-byte at-rest encryption key (off when unset) |
| `PORT` / `CUMULUS_CLOUD_PORT` | listen port (default 3020) |

## What's here

- `src/server.ts` — serves `public/` and mounts the Drive `/v1` API.
- `src/static.ts` — static file handler: path-traversal safe, strict CSP (adds only
  Amplitude to `connect-src`), SPA fallback. Unit-tested in `src/static.test.ts`.
- `public/` — the SPA: file browser, upload (with progress + drag-and-drop), folders,
  rename, move, trash/restore, share links, quota, and in-browser preview/download.
  Uses the shared Infinitum app shell (`app-shell.css`) and brand (`brand.css`).
- `public/id/button.js` — the drop-in **Sign in with Cumulus://ID** button.
- `public/analytics.js` + `public/vendor/` — Amplitude integration (page views/sessions
  only, US region), off until the public key and vendored SDK are provided.

## UI

The UI reuses the shared Infinitum design system unchanged: white paper, ink text,
hairline rules, the Helvetica stack, accent only on focus/hover. The Drive product
wordmark is `Cumulus://Cloud™`.

## Tests

```
node --test --experimental-strip-types src/static.test.ts
```
