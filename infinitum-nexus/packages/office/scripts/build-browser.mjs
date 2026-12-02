#!/usr/bin/env node
/*
 * Build a browser ES-module copy of @infinitum/office: strip TypeScript types and rewrite
 * relative `.ts` import specifiers to `.js`. The source is erasable-types TS, so the emitted
 * JS is the exact same code with types removed — no bundler, no transpile beyond stripping.
 *
 * Usage: node scripts/build-browser.mjs <outDir>
 */
import { stripTypeScriptTypes } from "node:module";
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = join(here, "..", "src");
const outDir = process.argv[2];
if (!outDir) {
  console.error("Usage: node scripts/build-browser.mjs <outDir>");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

const rewrite = (code) => code.replace(/(\bfrom\s*["'])(\.[^"']*?)\.ts(["'])/g, "$1$2.js$3");

const files = readdirSync(srcDir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));
let n = 0;
for (const f of files) {
  const ts = readFileSync(join(srcDir, f), "utf8");
  const js = rewrite(stripTypeScriptTypes(ts, { mode: "strip" }));
  writeFileSync(join(outDir, f.replace(/\.ts$/, ".js")), "/* Generated from @infinitum/office TypeScript — do not edit. Run packages/office/scripts/build-browser.mjs. */\n" + js);
  n++;
}
console.log(`Built ${n} browser module(s) into ${outDir}`);
