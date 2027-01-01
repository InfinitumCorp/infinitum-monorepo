# /CNDCTR/™ — Conductor

**Intent in. Outcome out.** /CNDCTR/ is Infinitum's AI execution engine. Describe an outcome; Conductor writes the plan, operates the interfaces (a real browser, your project folder, APIs and other Infinitum products), and proves the result is done before it says so.

It is also the **action layer for the Infinitum ecosystem**: when Spectre spots a renewal risk, METATRON¹⁰⁰ flags an event or [HRVST] captures a fault, a signal starts a plan and Conductor turns it into finished work — with a person's approval at every step that matters.

> You set the direction. Conductor carries it through.

## How it works

| | | |
|---|---|---|
| **01 Compose** | Write the **plan** | An executable plan: steps, permissions, checkpoints and a definition of success |
| **02 Connect** | Choose the **Instruments** | `browser` (Playwright/Chromium), `workspace` (files + shell), `http`, `ecosystem` (Infinitum products) |
| **03 Perform** | Run the **Performance** | An Observe → Think → Act loop on Claude. Every action is recorded with its risk, outcome and evidence |
| **04 Verify** | **Prove it worked** | An independent verifier with read-only tools checks every success criterion against live state and evidence |

### Three levels of autonomy

| Level | Reads | Routine writes | Irreversible (submit, pay, send, delete, publish, push) |
|---|---|---|---|
| **Rehearsal** | run | drafted, not run | drafted, not run |
| **Accompaniment** (default) | run | run | pause for approval |
| **Autopilot** | run | run | pause, unless the plan holds `standing.irreversible` |

The gate (`src/policy.ts`) is pure and deterministic. A tool whose permission the plan was not granted is blocked at every level.

### Encore · Recover · Handoff

- **Encore** — rerun a plan with new inputs (`{{name}}` placeholders in step instructions).
- **Recover** — resume a failed or handed-off run; completed steps are not repeated and the performer sees what the last attempt did.
- **Handoff** — when Conductor needs a person (sign-in, CAPTCHA, payment details, a judgment call) it writes `handoff/HANDOFF.md`, the browser session state and a last screenshot, then stops.

### Estimates and spending limits

Every plan shows a cost estimate before it runs, and every run tracks tokens and dollars as it goes (CLI, app, `run.usage`). Give a limit with `--budget 5` (or `budgetUsd` in the API): when it is reached, Conductor hands off instead of continuing, and `recover --budget 10` resumes with a higher limit.

### Saved plans, the Marketplace and Autopilot schedules

```bash
conductor save run_ab12cd34 supplier-quote          # keep a plan that worked
conductor play supplier-quote -i supplier="Globex"  # rerun it with new inputs
conductor export supplier-quote > quote.json         # Marketplace package (SHA-256 digest)
conductor import quote.json                          # install one; tampered packages are rejected
conductor schedule add weekly-quotes --score supplier-quote --daily 09:00 -i supplier=Acme --budget 3
```

A plan installed from someone else is untrusted: when it is played, its permissions are re-clamped to your account's ceiling and its instruments to the ones you have. Schedules run on Autopilot inside `conductor serve` and never overlap themselves.

### Safe by design

- Permissions belong to the plan and the account (`permissionCeiling`). The model proposes; the ceiling disposes. Nothing read during a run can expand them.
- Every tool output reaches the model wrapped as `<tool_output trust="untrusted">`, and the prompts treat it as data, never instructions.
- Conductor never types into password or payment-card fields, never creates accounts and never solves CAPTCHAs — those become a Handoff.
- Workspace paths are confined to the workspace folder; browser hosts can be allow-listed (`--allow-host`).
- Verified outcomes are attested on **Firmament Network** when it is connected (SHA-256 digest of plan, verdict and evidence).

## Quick start

```bash
npm install
npx playwright install chromium
export OMNIROUTE_API_KEY=...        # OmniRoute at http://localhost:20128 (open-weight models)
npm run build
```

```bash
# Rehearse first: plan and draft, change nothing
node dist/cli.js run "Find the three cheapest 27-inch 4K monitors on example-shop.com and list them with prices" -a rehearsal --headed

# Accompaniment: runs routine steps, asks before anything irreversible
node dist/cli.js run "Add a /healthz endpoint to this project, run the tests, and fix anything that fails" -w ../my-app

# Rerun a plan with new inputs
node dist/cli.js encore run_ab12cd34 -i supplier="Acme Corp"

# Resume after a failure or handoff
node dist/cli.js recover run_ab12cd34

# API + app (live view, approvals, evidence)
CONDUCTOR_CID_OWNERS=you@example.com node dist/cli.js serve   # http://localhost:7337, sign in with Cumulus ID
```

## Folding Conductor into every Infinitum product

Each product integrates in one of three ways:

**1. Call it (SDK).** Dependency-free, runs in Node, browsers, VEIL</> and edge runtimes.

```ts
import { ConductorClient } from "conductor/sdk";
const conductor = new ConductorClient({ baseUrl: process.env.CONDUCTOR_URL, token: process.env.CONDUCTOR_TOKEN });

const run = await conductor.run({ goal: "Compare these suppliers, prepare the order and bring me the final price for approval" });
for await (const ev of architect.events(run.id)) console.log(ev.type, ev.data);
```

**2. Signal it (triggers).** A product posts a signal; a matching rule starts a plan.

```ts
await conductor.signal("spectre", "renewal_risk", { account: "Acme", owner: "dana@acme.example", reason: "usage down 40%" });
```

Rules live in `conductor.triggers.json` (see `conductor.triggers.example.json`). Built-in defaults cover Spectre `renewal_risk`, [HRVST] `fault`, METATRON¹⁰⁰ `event` and Cumulus://Cloud `alert`. Signal payloads are flattened into the goal as data.

**3. Be played by it (Conductor action contract).** A product exposes actions Conductor can call as an Instrument. `conductor/adapter` implements the contract in a few lines (see [examples/spectre-adapter.ts](examples/spectre-adapter.ts)):

```ts
import { createActionHandler } from "conductor/adapter";
const conductor = createActionHandler({
  token: process.env.CONDUCTOR_PRODUCT_TOKEN,
  actions: {
    find_account:   { description: "Look up an account", risk: "read",  run: ({ query }) => crm.find(query) },
    draft_followup: { description: "Save a draft email", risk: "write", run: (p) => crm.draft(p) },
  },
});
http.createServer(async (req, res) => { if (await conductor(req, res)) return; /* your app */ });
```

The wire format:

```
GET  {baseUrl}/conductor/v1/actions            -> [{ name, description, risk }]
POST {baseUrl}/conductor/v1/actions/{action}   <- { runId, payload }   -> JSON
```

Configure with `CONDUCTOR_PRODUCT_<KEY>_URL` / `CONDUCTOR_PRODUCT_<KEY>_TOKEN` for `scalvs`, `spectre`, `hrvst`, `metatron`, `cumulus`, `firmament`, `veil`, `throne`, `fabric`, `eidetic`, `eon`, `conjure`.

| Product | Role with /CNDCTR/ |
|---|---|
| SCALVS.ai | the intelligence behind every step (swap in via the `Brain` interface) |
| +SPCTR (Spectre) | CRM follow-ups and routing; renewal-risk triggers |
| [HRVST] | Observe → Understand → Act: field faults become tickets |
| METATRON¹⁰⁰ | event triggers |
| Cumulus://Cloud | secure execution environments; alert triggers |
| Firmament Network | verified-outcome attestation (`attest` action) |
| VEIL</> | Conductor in the browser sidebar via the SDK |
| #THRONE | local / on-prem runs: point `Brain` at a local model, run `serve` on the box |
| CONJURE | pre-flight rehearsal of a plan's stakeholder reactions (planned) |

`/CNDCTR/ MIL` (ODIN° Decide layer) is a separate product on accredited infrastructure and is **not** built from this repository.

## Web app and Android app

**Web app.** `conductor serve` serves the app at http://localhost:7337. It is an installable web app: in Chrome or Edge choose *Install app*, or on a phone *Add to Home screen*. The page shell works offline, and runs always go to the live API.

**Android app.** `com.infinitum.conductor` is a native shell around the web app. It shows a connect screen for the server address and token, and the token stays on the phone. Build it without Gradle (you need the Android SDK build-tools and a JDK):

```bash
bash android/build.sh          # -> android/build/conductor.apk (debug-signed)
adb install -r android/build/conductor.apk
```

To reach the server over USB, run `adb reverse tcp:7337 tcp:7337` and use http://localhost:7337. If port 7337 is already taken on the phone, map another one, for example `adb reverse tcp:7338 tcp:7337` and http://localhost:7338. Over Wi-Fi, use http://<computer-ip>:7337 and run `conductor serve` with a token. Screenshots are in [android/screenshots](android/screenshots).

## HTTP API

| Method | Path | |
|---|---|---|
| `POST` | `/v1/runs` | start `{ goal, autonomy?, inputs?, startUrl?, permissions?, composeOnly? }` |
| `GET` | `/v1/runs`, `/v1/runs/:id` | list / get |
| `GET` | `/v1/runs/:id/events` | server-sent events (replay + live) |
| `POST` | `/v1/runs/:id/{perform,recover,encore,cancel}` | lifecycle |
| `GET` | `/v1/approvals` | decisions waiting for a person |
| `POST` | `/v1/approvals/:id` | `{ approved, note?, by? }` |
| `POST` | `/v1/signals/:product` | `{ type, payload }` ecosystem trigger |
| `GET` / `POST` / `DELETE` | `/v1/scores[/:name]` | saved plans (`POST { runId, name }` saves) |
| `POST` | `/v1/scores/:name/play` | `{ inputs?, autonomy?, budgetUsd? }` |
| `POST` | `/v1/scores/import` | install a Marketplace package |
| `GET` / `POST` / `DELETE` | `/v1/schedules[/:name]` | Autopilot schedules |

`POST /v1/runs`, `/recover` and `/encore` also accept `budgetUsd`.

People sign in with Cumulus://ID (OIDC issuer `https://id.cumuluscloud.app/realms/cumulus`, public client `conductor`, PKCE S256; "Create a Cumulus://ID" sends `prompt=create`). The web app (the Cumulus://ID button), the Android and desktop apps and the Chrome extension send that session as `Authorization: Bearer <access token>`. The server verifies it against the issuer's JWKS (ES256, `typ: at+jwt`, `iss`, `aud: conductor`, `exp`), confirms the session at the issuer's `userinfo`, keys the person by `sub` (the cid), and admits the cids, usernames, handles or emails in `CONDUCTOR_CID_OWNERS`. The extension, the desktop app and the Android app use the OIDC endpoints with a nonce and verify the ID token against the JWKS (`iss`, `aud`, `exp`, `nonce`) before keeping a session (on Android, `android/src/com/infinitum/conductor/CidIdToken.java` with `java.security`; its JVM tests run with `bash android/test.sh`, no Android SDK needed); the web button uses the issuer's `/api/id/*` compatibility routes. Sign-out revokes the token at the issuer. `CONDUCTOR_API_TOKEN` is for machines (scripts, MCP); nobody types it. With neither set, a local `conductor serve` stays open; the hosted Worker refuses `/v1`.

## MCP server (Claude Code, Cursor, other agents)

`conductor mcp` speaks MCP over stdio and drives a running `conductor serve` (at `CONDUCTOR_URL`, default `http://localhost:7337`, with `CONDUCTOR_API_TOKEN`). Add it to Claude Code:

```bash
claude mcp add conductor -- node /path/to/conductor/dist/cli.js mcp
```

Tools: `conductor_run` (with `wait`, `follow_up` to continue an earlier run, and `model`), `conductor_get_run`, `conductor_list_runs`, `conductor_pending_approvals`, `conductor_recover`, `conductor_cancel`. There is deliberately no approve tool: a calling agent can start and watch runs, but risky actions still wait for a person in the Conductor app or CLI.

### OpenClaw

`conductor openclaw` makes Conductor the coding agent of your [OpenClaw](https://docs.openclaw.ai) assistant, so you can ask for coding work from Telegram, WhatsApp, Discord or any other OpenClaw channel. It installs an `conductor` skill and registers this MCP server with `openclaw mcp add`. See [docs/openclaw.md](docs/openclaw.md).

## Library

```ts
import { createConductor } from "conductor";

const conductor = createConductor({ workspace: "./my-app", browser: { headless: false } });
conductor.on("event", (e) => console.log(e.type));
const run = await conductor.run("Build a landing page for the spring sale and check it renders", { autonomy: "accompaniment" });
console.log(run.status, run.verdict);
```

Bring your own `Instrument` (any object with `tools` and `execute`) or your own `Brain`.

## Configuration

| Variable | Default | |
|---|---|---|
| `OMNIROUTE_URL` | `http://localhost:20128/v1` | OmniRoute gateway; model `auto` unless `OMNIROUTE_MODEL` is set |
| `OMNIROUTE_API_KEY` | — | OmniRoute key |
| `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_AI_TOKEN`, `GROQ_API_KEY` | — | open-model backups (gpt-oss, Qwen3) |
| `CONDUCTOR_EFFORT` | `high` | `low` … `max` |
| `CONDUCTOR_FALLBACKS` | on | server-side refusal fallback; set `off` on Bedrock / Vertex / Foundry |
| `CONDUCTOR_DATA_DIR` | `.conductor` | runs, events, evidence |
| `CONDUCTOR_WORKSPACE` | `.conductor/workspace` | the folder Conductor may build in |
| `CONDUCTOR_CID_OWNERS` | — | Cumulus IDs (or usernames, handles, emails) who may use `/v1` |
| `CID_ISSUER` | `https://id.cumuluscloud.app/realms/cumulus` | Cumulus://ID issuer, e.g. a mirror |
| `CONDUCTOR_API_TOKEN` | — | machine bearer token for `serve` (scripts, MCP) |
| `CONDUCTOR_BRAIN` | automatic | `anthropic` forces one Claude model; `auto` requires routed models |
| `OMNIROUTE_URL` | — | route through OmniRoute, e.g. `http://localhost:20128/v1` (see below) |

## Automatic model selection (OmniRoute, Ollama and other open models)

Conductor can run on open-source and gateway models instead of, or alongside, Claude. A router picks a model for every call:

| Call | Tier | Why |
|---|---|---|
| Planning a task | `strong` | the plan decides everything that follows |
| Ordinary step turns | `act` tier (default `balanced`) | most clicks and reads are routine |
| A step whose tool calls keep failing | one tier up | escalate instead of looping |
| Verification | `strong` | the verdict must be trustworthy |

Within a tier the cheapest healthy model goes first. A model that errors, rate-limits or returns malformed output is skipped, and the call moves to the next one. The failing model then sits out for a cooldown. When no model of the needed tier exists, a stronger one is used, then a weaker one. Every call is priced with the model that actually answered.

**Quickest setup with [OmniRoute](https://github.com/diegosouzapw/OmniRoute)**, a self-hosted, OpenAI-compatible gateway in front of many providers, including free ones:

```bash
OMNIROUTE_URL=http://localhost:20128/v1      # OmniRoute's "auto" model routes upstream
OMNIROUTE_API_KEY=...                        # if your OmniRoute requires one
OMNIROUTE_FAST_MODEL=qwen3:8b                # optional: a cheap model for routine steps
OMNIROUTE_STRONG_MODEL=...                   # optional: a strong model for plans and verdicts
```

Conductor uses open-weight models only by default. Claude is used only if `conductor.models.json` names it or `CONDUCTOR_BRAIN=anthropic` is set. `CONDUCTOR_OPENAI_BASE_URL` plus `CONDUCTOR_OPENAI_MODEL` does the same for any other OpenAI-compatible endpoint, such as Ollama, LM Studio, vLLM, OpenRouter or LiteLLM.

**Full control** comes from a `conductor.models.json` file (copy `conductor.models.example.json`). It lists models with a `tier`, an optional `price` in USD per million tokens, a `vision` flag for models that can read screenshots, and `apiKeyEnv`, the *name* of the env var that holds the key. Keys themselves are rejected in this file. You can also override the routing `policy`.

```bash
conductor models     # routing table, and whether each model is reachable
```

During a run the CLI shows each routing decision, such as `⇢ act → ollama/qwen3 [fast]`.

Open models drive the browser well enough for routine steps. Keep a strong model for planning and verification, because that is where weak models make the most expensive mistakes. Text-only models get a note in place of screenshots, so set `vision: true` only for models that can actually read images.

## Safety and optional tools

| Topic | Doc |
|---|---|
| OS sandbox and command policy for workspace commands | [docs/sandbox.md](docs/sandbox.md) |
| One folder per run, concurrency limits, recovery | [docs/isolation.md](docs/isolation.md) |
| Playwright MCP as an alternative browser backend | [docs/playwright-mcp.md](docs/playwright-mcp.md) |
| `conductor scan`: osv-scanner, git-secrets, SkillSpector, garak | [docs/safety-scanning.md](docs/safety-scanning.md) |
| `conductor eval`: code-writing evals run in the sandbox | [docs/evals.md](docs/evals.md) |

Reading PDFs, Office files and other documents uses markitdown when it is installed
(`pipx install 'markitdown[all]'`). Open-source components and their licenses are listed in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Layout

```
src/
  types.ts            Score, Run, Evidence, Permission, Autonomy
  policy.ts           the autonomy gate and risk classifiers
  brain.ts            Claude (compose with structured output; perform with tool use)
  brains/openai.ts    any OpenAI-compatible model (OmniRoute, Ollama, vLLM, OpenRouter …)
  brains/router.ts    automatic model selection: tiers, escalation, failover, cooldowns
  brains/config.ts    conductor.models.json and OMNIROUTE_URL / CONDUCTOR_OPENAI_* shortcuts
  mcp.ts              MCP server for Claude Code, Cursor, OpenClaw and other agents
  openclaw-skill.ts   `conductor openclaw`: the OpenClaw skill and MCP registration
  conductor.ts        Compose → Perform → Verify, Encore / Recover / Handoff, approvals
  prompts.ts          system prompts and safety rules
  instruments/        browser (Playwright), workspace, http, ecosystem
  triggers.ts         ecosystem signal → plan rules
  server.ts           HTTP API + SSE + the web app
  sdk.ts              client for other products
  adapter.ts          action-contract handler for products Conductor plays
  usage.ts            token pricing, estimates, spending limits
  library.ts          saved plans and Marketplace packages
  schedules.ts        Autopilot schedules
  cli.ts              `conductor`
web/index.html     the web app
test/                 gate, conductor end-to-end, real Chromium, API + SDK, budgets, library, schedules, ecosystem + Firmament
examples/             spectre-adapter.ts
```

## Development

```bash
npm test          # vitest; the browser test drives real Chromium
npm run typecheck
npm run dev -- run "…" -a rehearsal
```

---

© Infinitum Corporation. Proprietary. AI-powered · Blockchain-governed™.

## Labyrinth client repositories

Explicit Cumulus ID-authenticated artifact save/load SDK and `/api/labyrinth` relay.
Existing product auth remains unchanged. [Integration and rollout contract](LABYRINTH.md).
