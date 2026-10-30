# Floss: from POC to project — refactor design

Date: 2026-10-30. Owner: Serhii.

## Intent

The live app in `poc/` (the multi-agent companion on top of the `claude` CLI, today on port 3100) is the product. It has outgrown "throwaway": `poc/server.js` (~115 KB, ~23 concerns sharing a dozen globals) and `poc/index.html` (~225 KB, one global script, one `paint()`, one ~100-case click switch) make every change a wade through everything. This refactor makes it a dedicated project: the app becomes the center of the repo, split into small isolated modules with clear responsibilities (SOLID, KISS, DRY), readable by a human or an agent without loading the whole app.

The app is also renamed: **Lookout → Floss**, everywhere.

## Goals

1. The app (server, UI, MCP relay) is the top-level code of the repo. The clickable prototype and everything from the prototyping phase move into `prototype/`, kept and still runnable.
2. Server and UI are split into native ES modules by responsibility; CSS into plain files by section.
3. Pure logic is separated from I/O and covered by tests; the event reducer is covered by replaying real recorded logs.
4. Rename to Floss, and migrate all existing data, so after cutover the owner's workflows, agents and chat history are all there.
5. The structure does not block the future goals: installable desktop web app (PWA, next) and tablet browser (far): strict server/UI split over HTTP + SSE, no assumption the browser is on the server's machine, layout CSS isolated so it can become responsive.

## Non-goals

- New features or behavior changes. Same features, same endpoints, same SSE patch types, same data shapes. The only intended differences are the name and fixed latent bugs found on the way (each called out in its commit).
- PWA manifest / service worker (follow-up).
- Tablet support, remote access, auth, touch (later, separate project).
- Rewriting the prototype.

## Anti-goals (failure even if it "works")

- Any external dependency added: no framework, bundler, TypeScript, type-checker, test library or runtime npm package. Vanilla HTML/CSS/JS, browser APIs and Node built-ins only. (Existing exceptions stay: marked and DOMPurify from the pinned CDN; `jsdom` dev dependency for the prototype check; `npx serve` for the prototype.)
- A build step.
- Lost or orphaned data: workflows, agent records, logs, images, templates, or Claude Code sessions that `--resume` can no longer find.
- Permanent backward-compatibility code (old env var names, old data dir fallback). Migration is a one-time script, plus the one-time localStorage migration below, which is removed after cutover.
- A step that leaves the app broken on `main`.
- Over-abstraction: DI containers, class hierarchies, event-bus frameworks, a homemade virtual DOM. Plain modules exporting functions.

## Constraints

- **Feature work on `poc/` is frozen until the refactor lands** (owner-approved default); each batch checks `main` has not moved under `poc/` before landing.
- **Small steps in a worktree, landed on `main` in batches** (owner's choice). Work happens in a separate git worktree on a branch off `main`, one small verified commit per step. At a few batch points (a natural group of steps, e.g. "prototype moved + harness", "server split", "UI split", "rename + migration") the branch is fast-forwarded onto `main` and the owner restarts 3100. Every commit, not only batch points, leaves a working app. The running 3100 server reads `poc/index.html` and `poc/mcp-relay.js` from the main checkout at runtime, which is why nothing structural lands on `main` between batches.
- **Never stop or restart the owner's running server on 3100** (the builder may itself be an agent of it). Verify every step on a second instance: different port (e.g. `FLOSS_PORT=3199`, `POC_PORT` before the rename) and a scratch data home (`FLOSS_HOME`/`POC_HOME` pointing at a copy of real data or a temp dir). The owner picks up changes when they restart 3100.
- Node >= 20.11 (`engines`; `import.meta.dirname`), built-ins only on the server; no `t.assert.snapshot` (needs 22.3); dependency versions (marked, DOMPurify, jsdom) are not bumped in this work; ES modules (`"type": "module"` or `.mjs`, builder's call) on both sides; browser loads `<script type="module">` directly, files map 1:1 to what runs.
- Follow the repo's existing style (terse, plain functions, comment density as today). Existing UI copy rules apply.

## Target layout (decided in conversation; inner file names are the builder's)

```
server/        Node, ES modules, built-ins only
  main.js      bootstrap + shutdown (ordering lives here and only here)
  config.js    env, paths, constants
  agents/      process lifecycle, stream-json reducer, delivery/queue, permissions, inter-agent relay
  store/       state collections + mutators, persistence (atomic writes, debounce), restore/replay
  git/ files/ tasks/ templates/ repos/ changes/ visuals/ render/   one folder per feature
  http/        router + SSE broadcast; each feature exports its own routes
web/           static UI
  index.html
  css/         theme.css (light+dark tokens, once), base, layout, chat, composer, flow, blocks, graph, files, dialog …
  js/          state.js (S, UI, apply), router for data-act, one module per block/panel, shared helpers
mcp/relay.js   MCP stdio relay
test/          node:test
prototype/     unchanged prototype + prototype/docs/ + its check tool
docs/          Floss docs; README.md and CLAUDE.md stay at the repo root, rewritten for Floss
```

## Design rules

### Server
- Features never import the HTTP layer. `http/` imports features' route tables.
- All shared mutable state (agents, procs, links, workflows, waiting, seqs, scan results, runs, templates…) is owned by `store/` and changed only through its exported mutators. No reassigned exported `let`s.
- The spawn → onLine → onEvent → onIdle → deliver → resume → spawn cycle is wired in one composition module so there are no circular imports; the reducer gets its side effects (emit, save, spawn/deliver, place) passed in.
- Replay safety becomes structural: during restore the reducer runs with side-effect functions that cannot write stdin, spawn, append logs, emit or save — not just a `p.replay` check in one place.
- The hidden contract "visuals/changes scanners parse `toolLabel` output from chat items" is made explicit (one shared function/format), not duplicated.
- `git` exec wrapper lives in `git/` and is imported by repos/changes/files/render.
- Pure logic in small files: diff parsing, markdown/HTML render, tasks.json handling (`jsonc`, vars, labels, quoting), git porcelain parsing, `toolLabel`, `clip`, hues, `slug`/`sha`, ctags/yaml outline.
- Load-time side effects (settings read, ctags detection, CSP hashes) move into explicit init called from `main.js`.

### UI
- Each block/panel is one module: renders from state, declares its own `data-act` handlers and its own load/paint. A tiny central router dispatches delegated events to them; the 100-case switch disappears.
- `S` (server mirror, written only by `apply`) and `UI` (page state) stay as two objects, owned by `state.js`.
- Rendering approach stays: template strings + innerHTML, rAF batching, the existing focus/caret/scroll preservation, layout moving existing `<section data-blk>` nodes. No diffing library.
- Shared helpers (`esc`, `$`, icons, `store`/keys, `post`/`gget`, `md`, time/format) in one or a few helper modules — one copy each.
- Theme tokens defined once (today the dark block is duplicated). Both themes still work.
- Module hazards: ~14 reassigned top-level `let`s (S, live, drag state, paintLater, shown, vfFitted, raf) and ~50 global listeners whose registration order is behavior; module boundaries must keep both intact.

### Tests
- `node:test` via `npm test`. Highest value first: a characterization harness that restores from recorded fixture logs and snapshots the resulting state, written **before** the server split so it proves behavior neutrality across the whole refactor. Then unit tests for the pure modules as they are extracted.
- Fixtures are small, committed, and contain no secrets or private chat (builder trims or synthesizes them from real logs).
- UI: jsdom does not run `<script type="module">`, so the UI check drives the headless Chromium already in the owner's Playwright cache (dev-time tool, not in package.json; owner-approved default). It loads a test instance, fails on any `pageerror`/console error, and asserts a boot sentinel set by the entry module.
- Test output pristine.

## Rename: Lookout → Floss

- Code, UI title, package name, env vars (`POC_PORT` → `FLOSS_PORT`, `POC_HOME` → `FLOSS_HOME`, `POC_MODEL` → `FLOSS_MODEL`, `LOOKOUT_AGENT`/`LOOKOUT_PORT` → `FLOSS_*`), npm scripts (`npm start`, `npm run restart`, `npm test`, `npm run check`), `.vscode/tasks.json` labels, MCP server name (agents' tools become `mcp__floss__send_to` / `mcp__floss__list_agents`), data dir `~/.floss`, docs. Hard switch — old names don't keep working.
- **Browser localStorage** (`lookout.*` keys: per-workflow layouts, favorites, pins, archived, folded blocks, sorts, open folders, graph repos; some values hold the absolute repo path) is migrated by one-time code in the page: rename keys to the new prefix and rewrite old repo paths, on first load. It lands with the cutover and is deleted in a follow-up commit once the owner has opened Floss once (owner's choice; temporary compatibility code approved for this only).
- The prototype keeps "Lookout" in its own docs as history.
- `docs/decisions.md` stays in `docs/` (product decision history continues); text referring to the product becomes Floss, historical quotes untouched.

## Cutover migration (one-time script, run by the owner)

Everything moves: data, repo folder, GitHub repo, Claude Code's session folder. A script in `tools/` (e.g. `migrate-to-floss.sh`; language builder's call, built-ins only), idempotent, with a dry-run mode that prints every action, and refusing to run while a server listens on 3100:

0. Refuses to run while port 3100 listens or any `claude` process has a cwd under the repo; the owner runs it from a plain terminal. Removes the refactor worktree first.
1. `~/.lookout/<old-repo-slug>/` → `~/.floss/<new-repo-slug>/` (slug = repo path with non-alphanumerics → `-`, so it changes with the folder rename). Other contents of `~/.lookout` (e.g. `templates/`) move too.
2. Rewrite the old repo path to the new one in workflow JSONs (agents' `dirs`, workflows' `dirs`) **and in agent logs**, and `mcp__lookout__` → `mcp__floss__` in logs. Restore depends on both (agent places / Changed files credit, visuals and docs scanners, `toolLabel` for past `send_to` calls), so "logs are history" yields to "migrate everything". Originals are backed up first (e.g. a `~/.lookout` tarball) before anything is changed. *(Claude's call, from the owner's "just migrate everything".)*
3. Every `~/.claude/projects/-Users-serhiip-projects-lookout*` dir → `…-floss*`, with `mcp__lookout__` and old repo paths rewritten in session transcripts; `~/.claude/history.jsonl` entries for the repo rewritten, so `claude --resume` finds sessions of agents whose cwd was the repo (and Claude Code's memory for this repo comes along).
4. Rename the repo folder `~/projects/lookout` → `~/projects/floss`.
5. Copy the `~/.claude.json` project entry keyed by the old repo path to the new path (backup of the file first; old entry left in place) so trust and per-project settings carry over. *(Claude's call.)*
6. Rename the GitHub repo `serhiipalkin/lookout` → `floss` and update `origin` (outward-facing: the script prints the `gh repo rename` command; the owner runs it or confirms).

The owner stops 3100, runs the script, starts Floss from the new folder. This is the last step of the plan.

## Order of work (decided: small steps in a worktree, batched to main; exact steps are the builder's)

1. Move prototype-phase material into `prototype/` (docs that describe only the prototype → `prototype/docs/`; `tools/check.js` → prototype's tooling; `npm run check` keeps working).
2. Characterization test harness on the current server.
3. Server split, concern by concern, harness green after each.
4. UI split: CSS files first, then JS modules block by block.
5. Rename to Floss in names that touch no data: UI title, package name, docs; README/CLAUDE.md rewritten for Floss (how to run, layout, verify-before-handback for the app instead of the prototype).
6. Migration script, plus — in the same final commit — the renames that touch data or the running setup: data dir `~/.floss`, `FLOSS_*` env vars, MCP server name, npm scripts. Owner runs cutover right after. *(Claude's call: so a restart between steps 5 and 6 never opens an empty app.)*

## Verification per step

- `npm test` (and `npm run check`) green, output pristine.
- Second instance on another port with scratch data home starts, restores workflows, shows chats; click through the area touched in light and dark mode and at ~400px width; for server agent changes, start an agent, send a message, fork, stop/resume.
- No `pageerror` in a headless browser load of the second instance.

## Left to the builder

Inner module/file names and granularity, the exact step sequence and commit boundaries, `.mjs` vs `"type": "module"`, how fixtures are produced, which prototype-era docs move, the router API shape — within the rules above.
