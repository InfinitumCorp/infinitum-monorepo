# Cumulus://Headquarters

The home of the **Cumulus office suite**, renamed to **Cumulus://Headquarters**: the
Cumulus apps — **Cumulus://Dox** (documents), **Cumulus://Spreads** (spreadsheets) and
**Cumulus://Podium** (presentations) — together with **Cumulus://Cloud Drive**, all on one
**Cumulus://ID**.

This app is the suite launcher: a single branded home that signs people in with Cumulus://ID
and sends them into each app. The editors themselves (Dox/Spreads/Podium) run in the Cumulus
web client; Drive is the standalone `apps/cumulus-drive` app. Headquarters keeps no data of
its own.

## Run

```
node --experimental-strip-types src/server.ts   # http://127.0.0.1:3030
```

## What's here

- `src/server.ts` — static server for `public/` (reuses the shared path-safe, CSP-strict
  static handler; `src/static.test.ts` covers it).
- `public/index.html` — the launcher: app cards + Cumulus://ID sign-in, on the shared shell.
- `public/hq.js` — greets a signed-in person (CSP-safe, event-driven).
- `public/analytics.js` + `public/vendor/` — Amplitude (page views/sessions only, US region),
  off until the public key and vendored official SDK are provided.

The UI reuses the shared Infinitum design system unchanged. The suite wordmark is
`Cumulus://Headquarters™` (`packages/brand`, id `cumulus-hq`).

## Office features

Dox, Spreads and Podium already cover the core of Google Docs / Microsoft Office:
rich-text documents (headings, lists, tables, images, links, color/highlight, align,
undo/redo, export to HTML/text/PDF), spreadsheets with a formula engine, and presentations.
Headquarters is where they are branded and launched as one suite; feature parity continues
in those editors.
