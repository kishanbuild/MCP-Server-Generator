# Minimal MCP Server Generator for Rocket.Chat (`rc-mcp`)

> **Open-Source Community Project for [Rocket.Chat](https://rocket.chat) · Zero-LLM Deterministic MCP Codegen · Created by [Kishan Patel (@thekishandev)](https://github.com/thekishandev)**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](tsconfig.json)
[![Tests](https://img.shields.io/badge/Vitest-201%20Passing%20(35%20Suites)-10B981?style=flat-square)](#verification--testing)
[![Token Savings](https://img.shields.io/badge/Context%20Reduction-~99.5%25%20Avg-F59E0B?style=flat-square)](#benchmarks--token-footprint)
[![Walkthrough Video](https://img.shields.io/badge/Video%20Walkthrough-YouTube-FF0000?style=flat-square&logo=youtube&logoColor=white)](https://youtu.be/kqjsCxgBl5A)
[![License: MIT](https://img.shields.io/badge/License-MIT-64748B?style=flat-square)](#license)

`rc-mcp` generates **standalone, production-ready Model Context Protocol (MCP) servers** tailored to your exact Rocket.Chat workflow—replacing monolithic 590-endpoint API wrappers with minimal, type-safe, multi-step TypeScript tools.

Everything from OpenAPI discovery to server scaffolding runs **100% deterministically with zero LLM codegen calls**.

---

## Visual Walkthrough & Showcase

![rc-mcp CLI and Benchmark Animation](./assets/rc-mcp-demo.gif)

> **Media:** [Watch HD WebM Walkthrough](./assets/rc-mcp-demo.webm) · [Full Video Demo on YouTube](https://youtu.be/kqjsCxgBl5A)

![rc-mcp CLI, Validation, and Benchmark Showcase](./assets/Showcase.png)

---

## Why Minimal MCP Servers Matter

Exposing the entire Rocket.Chat REST API inside a single MCP server injects hundreds of verbose OpenAPI schemas into every LLM prompt turn—consuming context budget before the conversation even begins and degrading tool-selection accuracy.

| Metric | Monolithic RC MCP Wrapper | `rc-mcp` Minimal Server | Reduction |
| :--- | :--- | :--- | :--- |
| **Exposed Endpoints / Tools** | 590 REST endpoints (12 specs) | 1–4 composed workflow tools | **~99.5% avg** |
| **Context Window Footprint** | ~158,217 tokens per turn | ~1,564 avg tokens per workflow | **~99.5% avg** |
| **Sample 2-Endpoint Spec** (`postMessage` + `channels.create`) | 631 ops · 2.0 MB · 641,096 tok | 2 ops · 8.2 KB · 2,032 tok | **99.7%** |
| **Codegen LLM Calls** | Repeated manual prompting | **0** (Handlebars + OpenAPI AST) | **100% deterministic** |
| **Auth Header Noise** | Repeated in every tool schema | Stripped into startup `.env` client | **0 schema tokens** |

---

## Architecture

![rc-mcp Architecture Diagram](./assets/architecture.png)

### How the 3-Stage Pipeline Works

1. **Intent Discovery & Workflow Matching (`src/core/suggest-engine.ts`, `src/core/workflow-registry.ts`)**
   - Ranks endpoints across all **12 Rocket.Chat OpenAPI domain specs** (`590` indexed operations) offline using TF-IDF scoring, a **59-entry synonym expansion map** (`synonym-map.ts`), and greedy cross-domain clustering.
   - Matches multi-step intents to **13 predefined composite workflows** (such as `onboard_user` and `setup_project_workspace`) that orchestrate sequential REST calls in a single MCP tool invocation.
   - Built around an extensible `ProviderConfig` interface (`src/core/provider-config.ts`) so additional OpenAPI service specs can plug into the same generator pipeline.

2. **Lazy OpenAPI Extraction & Deterministic Codegen (`src/core/schema-extractor.ts`, `src/core/tool-generator.ts`, `src/core/workflow-composer.ts`)**
   - Scans `.cache/<domain>.json` lazily (loading only the 1–3 relevant domain specs rather than parsing all 12 specs upfront) with an **offline stale-cache fallback** if upstream fetches fail.
   - Resolves `$ref` dependencies via `@apidevtools/swagger-parser`, prunes unused component schemas, strips `X-Auth-Token` / `X-User-Id` headers from tool inputs, and emits strict **Zod** schemas paired with concise typed TypeScript handlers.

3. **Hardened Scaffolding, Validation & MCP Integration (`src/core/server-scaffolder.ts`, `src/core/security.ts`, `src/extension/server.ts`)**
   - Scaffolds a self-contained ESM TypeScript package (`@modelcontextprotocol/sdk`, `zod`, `src/server.ts`, `src/rc-client.ts`, `src/tools/*.ts`, `tests/*.test.ts`, `GEMINI.md`, `gemini-extension.json`, `.env`, `.env.example`).
   - Automatically runs `npm install`, compiles TypeScript (`tsc --noEmit`), executes structural & Zod checks (`rc-mcp validate --deep`), computes minimality savings (`rc-mcp analyze`), and optionally registers the generated server in `~/.gemini/settings.json`.

---

## Quick Start

### Prerequisites

- **Node.js `>= 18.0.0`** and **npm**
- A running Rocket.Chat instance URL + Personal Access Token (`RC_AUTH_TOKEN`, `RC_USER_ID`) for live execution

### Install & Build

```bash
git clone https://github.com/thekishandev/MCP-Server-Generator.git
cd MCP-Server-Generator
npm install
npm run build
```

*(Optional)* Link the CLI globally as `rc-mcp`:

```bash
npm link
```

### CLI Usage (`rc-mcp`)

Run `node dist/cli/index.js` (or `rc-mcp` if linked):

```bash
# 1. Discover minimal endpoint clusters from plain English (offline TF-IDF)
rc-mcp suggest "create project channel, invite members, send welcome update"

# 2. Measure endpoint, spec-size, and token savings before generating
rc-mcp analyze --endpoints post-api-v1-chat.postMessage,post-api-v1-channels.create

# 3. Generate a standalone server from specific endpoints (with Gemini extension setup)
rc-mcp generate \
  --endpoints post-api-v1-channels.create,post-api-v1-channels.invite,post-api-v1-chat.postMessage \
  --name project-bot \
  --rc-url http://localhost:3000 \
  --gemini

# 4. Generate a server from high-level composite workflows
rc-mcp generate \
  --workflows onboard_user,setup_project_workspace \
  --name team-onboarding \
  --rc-url http://localhost:3000 \
  --gemini

# 5. Audit any generated server (structure, MCP compliance, Zod coverage, tsc --noEmit)
rc-mcp validate examples/onboarding --deep
```

#### CLI Commands Summary

| Command | Arguments / Flags | Description |
| :--- | :--- | :--- |
| `suggest` | `<intent>`, `--top <n>`, `--json`, `--generate`, `-o`, `--gemini`, `--rc-url` | Maps natural language to ranked Rocket.Chat endpoint clusters and optionally chains directly into `generate`. |
| `analyze` | `--endpoints <paths>`, `--json` | Computes endpoint reduction, spec weight pruning, and estimated tool-definition token savings. |
| `generate` | `--endpoints <paths>`, `--workflows <names>`, `-o`, `-n`, `--rc-url`, `--gemini` | Scaffolds a complete standalone TypeScript MCP server with Zod schemas, Vitest stubs, and docs. |
| `validate` | `<server-dir>`, `--deep` | Runs structural checks, MCP SDK checks, Zod test coverage checks, `.env.example` verification, and optional `tsc --noEmit`. |

---

## Gemini CLI Extension (`rc-mcp-generator`)

The repository ships a root `gemini-extension.json` (`rc-mcp-generator` v0.2.0) and `GEMINI.md` agent guide plus a `/rc:generate` shortcut command ([`commands/rc/generate.toml`](./commands/rc/generate.toml)).

Register and inspect the generator inside Gemini CLI, or use its **7 exposed MCP tools** directly from any MCP-compatible client:

| MCP Tool | Input Schema | Purpose |
| :--- | :--- | :--- |
| `rc_suggest_endpoints` | `{ intent, top? }` | Offline TF-IDF semantic clustering across 12 Rocket.Chat domains. |
| `rc_search_endpoints` | `{ query, limit? }` | Exact keyword search across endpoint operationIds, paths, and descriptions. |
| `rc_discover_endpoints` | `{ expand?: string[] }` | Progressive disclosure: summarizes all 12 domains (~180 tokens) and expands selected tags on demand. |
| `rc_list_workflows` | `{}` | Lists all 13 built-in multi-step platform workflows and chained steps. |
| `rc_generate_server` | `{ endpoints?, workflows?, serverName, rcUrl?, rcAuthToken?, rcUserId?, outputDir? }` | Scaffolds, installs, builds, validates, analyzes, and registers the server in `~/.gemini/settings.json` in one call. |
| `rc_analyze_minimality` | `{ operationIds: string[] }` | Reports pruned component counts, spec byte savings, and token footprint estimates. |
| `rc_validate_server` | `{ serverDir, deep? }` | Audits a generated server directory for structure, Zod tests, and optional TypeScript compilation. |

> See [DEMO_GUIDE.md](./DEMO_GUIDE.md) for curated end-to-end agent prompts and walkthrough scenarios.

---

## Built-in Platform Workflows (13 Multi-Step Operations)

| Workflow Name | Steps | Chained Operation |
| :--- | :---: | :--- |
| `send_message_to_channel` | 2 | Resolve channel ID by room name -> post message |
| `create_project_channel` | 3 | Create channel -> set description -> set topic |
| `invite_users_to_channel` | 2 | Resolve room ID -> invite user |
| `create_discussion_in_channel` | 2 | Resolve parent room ID -> create threaded discussion |
| `send_and_pin_message` | 2 | Post message -> pin message by returned ID |
| `send_dm_to_user` | 2 | Create direct room (`post-api-v1-dm.create`) -> send message |
| `set_status_and_notify` | 3 | Update user status -> resolve channel -> post update |
| `archive_channel` | 2 | Resolve room ID -> archive channel |
| `setup_project_workspace` | 4 | Create channel -> set description -> set topic -> post welcome message |
| `react_to_last_message` | 2 | Fetch recent room message -> add emoji reaction |
| `onboard_user` | 4 | Look up user -> resolve room -> invite user -> post welcome message |
| `setup_webhook_integration` | 2 | Resolve channel -> register incoming webhook integration |
| `export_channel_history` | 2 | Resolve room ID -> fetch channel message history |

Reference generated servers live under [`examples/`](./examples/) (`build`, `integrations`, `moderation`, `onboarding`, `standup`).

---

## Benchmarks & Token Footprint

Re-run the reproducible benchmark suite against the cached Rocket.Chat OpenAPI specs anytime:

```bash
npm run benchmark
```

Latest measured run across all **12 cached Rocket.Chat OpenAPI domain specs** (`590` total endpoints, updated in [benchmarks/BENCHMARKS.md](./benchmarks/BENCHMARKS.md)):

- **Monolithic Full-API Server Baseline**: `~158,217` tokens across `590` endpoints
- **Workflow-Scoped Generated Servers (`13/13` workflows)**: `~1,564` average context tokens (`99.5%` average context reduction)
- **Live Validation (`examples/onboarding --deep`)**: `28 passed, 0 issues` · `100% (5/5)` tool test coverage · `0` TypeScript errors

---

## Security & Hardening

Generated servers and the generator CLI/extension enforce strict defensive defaults (`src/core/security.ts`):

- **Input & Path Validation**: `sanitizeServerName()` restricts generated package names to `^[a-zA-Z0-9_-]{1,64}$`; `resolveContainedPath()` prevents directory traversal (`../`) escapes out of the target output root.
- **Shell-Free Subprocess Execution**: CLI auto-generation and MCP extension `npm install` / `npm run build` / `tsc --noEmit` invocations use `execFileSync` (no shell command interpolation).
- **Credential Hygiene**: `validateRcUrl()` enforces `http:` / `https:` URLs, `sanitizeEnvValue()` strips `\r`, `\n`, and null bytes, `.env` files are written with restrictive `0o600` permissions, and `.env.example` keeps `RC_AUTH_TOKEN` and `RC_USER_ID` blank (`""`) so secrets are never committed.
- **Runtime Client Safeguards**: Generated `rc-client.ts` normalizes endpoint paths and attaches a 30-second `AbortSignal.timeout(30_000)` guard to every Rocket.Chat HTTP request.
- **OpenAPI Allowlisting & Cache Resilience**: `SchemaExtractor` validates domain names against `RocketChatProvider.domainNames` and falls back cleanly to stale `.cache/<domain>.json` files when offline.

---

## Verification & Testing

```bash
npm run lint    # tsc --noEmit (0 errors)
npm run build   # Compile TypeScript -> dist/
npm test        # Vitest suite (generator core, security, E2E workflows, examples)
```

- **Current Verified Suite Status**: `35 test files passed (201 passing tests, 0 skipped, 0 failed)` · `0` TypeScript errors.

---

## Project Structure

```text
MCP-Server-Generator-main/
├── src/
│   ├── cli/
│   │   └── index.ts                 # Commander CLI (suggest, analyze, generate, validate)
│   ├── core/
│   │   ├── index.ts                 # Core public exports
│   │   ├── provider-config.ts       # Extensible ProviderConfig + 12 Rocket.Chat domains
│   │   ├── schema-extractor.ts      # Lazy OpenAPI loader, $ref dereferencer & cache fallback
│   │   ├── suggest-engine.ts        # Offline TF-IDF semantic discovery & clustering
│   │   ├── synonym-map.ts           # 59-entry intent synonym dictionary
│   │   ├── minimality-analyzer.ts   # Component pruning & token footprint analyzer
│   │   ├── tool-generator.ts        # Zod schema & TypeScript tool emitter
│   │   ├── workflow-registry.ts     # 13 built-in Rocket.Chat workflow definitions
│   │   ├── workflow-composer.ts     # Multi-step dependency & response wiring generator
│   │   ├── server-scaffolder.ts     # Standalone ESM MCP server scaffolder & 30s client
│   │   ├── gemini-integration.ts    # ~/.gemini/settings.json registration helpers
│   │   ├── security.ts              # Input sanitization, URL checks & path containment
│   │   └── types.ts                 # Shared TypeScript interfaces
│   └── extension/
│       └── server.ts                # Stdio MCP extension server (7 rc_* tools)
├── benchmarks/
│   ├── run-benchmarks.ts            # Context bloat & minimality benchmark runner
│   └── BENCHMARKS.md                # Measured workflow vs monolithic baseline report
├── commands/rc/generate.toml        # Gemini CLI custom /rc:generate prompt command
├── examples/                        # Standalone generated servers (build, integrations, moderation, onboarding, standup)
├── tests/                           # Generator unit, security, workflow, and E2E test suites
├── assets/                          # Architecture diagram, showcase image, GIF & WebM demos
├── gemini-extension.json            # Extension manifest (rc-mcp-generator)
├── GEMINI.md                        # Agent instructions for one-shot generation
├── DEMO_GUIDE.md                    # Interactive demo scenarios
└── README.md
```

---

## License

MIT — A Personal Open-Source Community Project for [Rocket.Chat](https://rocket.chat) by [Kishan Patel (@thekishandev)](https://github.com/thekishandev).
