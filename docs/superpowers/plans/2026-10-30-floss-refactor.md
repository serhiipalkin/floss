# Floss refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn `poc/` into the Floss app at the center of the repo, split into small ES modules with tests, then rename and migrate all data.

**Architecture:** Black-box characterization tests (spawn the server against fixture data, compare `/api/state` and routes to committed goldens) are written first and stay unchanged through the split, proving behavior neutrality. The server is moved to `server/` as ESM, then split concern by concern; the UI to `web/` with CSS files and JS modules, checked by a headless-Chromium smoke test. Rename + migration land last, together.

**Tech Stack:** Node >= 20.11 built-ins, `node:test`, vanilla HTML/CSS/JS ES modules, marked + DOMPurify (pinned CDN, unchanged), Playwright Chromium from the local cache for the UI check only.

**Spec:** `docs/superpowers/specs/2026-10-30-floss-refactor-design.md`. Audits: `docs/superpowers/archaeology/…`, `docs/superpowers/expert/…`, `docs/superpowers/library-audit/2026-10-30-2026-10-30-floss-refactor-design.md`.

## Global Constraints

- No new dependencies, no build step, no TypeScript; Node built-ins on the server; `engines.node: ">=20.11"`.
- Behavior-neutral: same routes, SSE patch types, persisted shapes; goldens change only in the rename task, deliberately.
- Never stop or restart the process on port 3100. Test instances: `POC_PORT=3199` (later `FLOSS_PORT`), `POC_HOME=<temp dir>`.
- Work in worktree `../lookout-refactor` on branch `refactor/floss`; land on `main` only at batch points (fast-forward), each followed by the owner restarting 3100. `poc/` feature work on `main` is frozen meanwhile; before landing, `git log <base>..main -- poc` must be empty, else stop and report.
- `REPO` (the data slug source) must remain the repo root: asserted by test.
- The persisted log line type `'poc'` is data, never renamed.
- Don't bump marked, DOMPurify or jsdom. Don't use `t.assert.snapshot`.
- Every commit leaves a working app: `npm test` green and pristine; UI tasks also `npm run check:ui`.

## Review Focus

1. Restore from real-shaped logs yields identical state after every server step — Task 2 golden, run every task.
2. A page reload after the split loads every module (MIME, no-cache, path traversal blocked) — Task 3 static-route tests.
3. Replay never writes stdin/spawns/appends logs — Task 5 test: restore leaves fixture logs byte-identical and spawns nothing.
4. `send_to` past calls still label correctly after the MCP rename (prefix length) — Task 11 `toolLabel` test with both prefixes' fixtures rewritten.
5. Migration on a copy of real data is idempotent, boundary-aware and loses nothing — Task 12 dry-run + double-run tests.

---

## Batch A — groundwork (land + restart after Task 2)

### Task 1: Worktree, prototype move, ESM-ready package

**Files:**
- Move: `docs/{brainstorm,concept,overview,prior-art,prototype-internals,roadmap,data-sources}.md` → `prototype/docs/` only where the doc describes the prototype; product docs (`decisions.md`, `data-sources.md` if it describes real harness data) stay in `docs/`. Fix relative links.
- Move: `tools/check.js` → `prototype/tools/check.cjs` (path to `../index.html` adjusted).
- Modify: `package.json` (`"type": "module"`, `engines`, scripts `check` → prototype check, `test` → `node --test test/`), `.vscode/tasks.json` (Check task label/detail), `CLAUDE.md`/`README.md` links.

- [ ] `git worktree add ../lookout-refactor -b refactor/floss` (via superpowers:using-git-worktrees).
- [ ] Do the moves; `node prototype/tools/check.cjs` passes; `npm run check` passes.
- [ ] Commit `Move prototype-phase docs and check under prototype/`.

### Task 2: Characterization harness

**Files:**
- Create: `test/fixtures/home/` — a store tree for one slug placeholder: `index.json`, `workflows/wf-1.json`, `workflows/wf-2.json` (one with `dirs` pointing at `test/fixtures/repo`), `logs/agent-*.jsonl`, `commands.json`, `settings.json`.
- Create: `test/fixtures/repo/` — tiny git-free folder with a file and a `.vscode/tasks.json`.
- Create: `test/helpers/server.mjs`, `test/restore.test.mjs`, `test/routes.test.mjs`, `test/golden/state.json`, `test/golden/routes.json`.

**Fixture content:** logs built from real line shapes (`~/.lookout/-Users-serhiip-projects-lookout/logs`) with text scrubbed, covering: `poc` spawn/stdin/stderr/permit/exit (incl. `by:'user'`), `system` init (with `cwd`), assistant text + `tool_use` (Bash, Edit, Write of an `.html` visual and a `.md` doc, `Agent`, `mcp__lookout__send_to`), user `tool_result`, `result` with usage, `control_request` can_use_tool + matching answer and one unanswered, `conversation_reset`, `session_title_changed`, `commands_changed`, a fork agent (`forkedFrom`), a built-in sub-agent via `parent_tool_use_id`, a `pending` message in a workflow file, and one agent with no log ("History not found"). Paths inside fixtures use the token `@REPO@`.

**Interfaces — Produces:**
- `startServer({ entry = 'poc/server.js', home }) -> Promise<{ port, url, stop(): Promise<{stdout, stderr}> }>`: copies `test/fixtures/home` to `<tmp>/<slug of repo root>/`, replacing `@REPO@` with the checkout root; spawns `node <entry>` with `POC_PORT` = free port, `POC_HOME` = tmp, `CLAUDE_BIN` = `/nonexistent/claude`, `PATH` without ctags dirs fixed; waits for the listen line; captures stdout/stderr.
- `normalize(state) -> state`: replaces the checkout root with `@REPO@`, drops `mtime`-like and wall-clock fields (`created` only where it is wall clock for new objects), keeps log-derived `at`.

- [ ] Write `restore.test.mjs`: `GET /api/state` normalized deepStrictEquals `test/golden/state.json`; also the first SSE `snapshot` from `/events` minus `repos/changes` deepStrictEquals `golden.snapshot`; asserts stderr contains only the expected `Could not list slash commands` line.
- [ ] Write `routes.test.mjs`: status + content-type for every route in the archaeology route table (GET pages with fixture ids, `/api/fs/list`, `/api/tasks`, git routes on a non-repo → error status, `415` for non-JSON POST to `/api/tasks/run` and `/api/edit`, unknown path → 404) against `golden/routes.json`. No route that spawns `claude` or an editor is called.
- [ ] Generate goldens from current `poc/server.js` (`UPDATE_GOLDEN=1 npm test`), inspect them by hand (chats rebuilt, builtin claimed, pending queued, no-history note), commit.
- [ ] `npm test` green twice in a row, output pristine.
- [ ] Commit `Characterization tests: restore and routes against fixture store`.
- [ ] **Land batch A**: check freeze, fast-forward `main`, tell owner to restart 3100 (nothing in `poc/` moved, so restart is optional here).

## Batch B — server (land + restart after Task 7)

### Task 3: Move to `server/`, `web/`, `mcp/` as ESM

**Files:** `poc/server.js` → `server/main.js`; `poc/index.html` → `web/index.html`; `poc/mcp-relay.js` → `mcp/relay.js`; `poc/README.md` → `docs/app.md` (paths updated); `tools/poc-restart.sh` (runs `server/main.js`); `poc/.gitignore` → root `.gitignore` entries (`logs/`, `last-run.jsonl`); test helper default entry → `server/main.js`.

- [ ] Write `test/static.test.mjs`: `GET /` → `text/html`; `GET /js/x.js` (temp file placed in `web/js/` by the test) → `text/javascript` + `cache-control: no-cache`; `GET /css/x.css` → `text/css`; `GET /js/../../package.json` and `%2e%2e` variants → 404; `GET /js/missing.js` → 404 without crashing.
- [ ] Run: fails (no static route).
- [ ] Convert to ESM (`import … from 'node:fs'` etc., `import.meta.dirname`, inline `require('child_process')` sites to top imports). `REPO = path.resolve(import.meta.dirname, '..')`. Add `serveStatic(req, res)` for `/js/*` and `/css/*` from `web/` with the guard; GET `/` streams `web/index.html` with an error handler. `RELAY` → `mcp/relay.js` (ESM).
- [ ] Add `test/config.test.mjs`: the server's startup line reports `default cwd for claude: <repo root>`.
- [ ] `npm test` green (goldens unchanged). Manual: second instance on 3199 with a copy of real store, open page, start an agent with real `claude` (haiku), send, fork, stop, resume; `list_agents` works via relay.
- [ ] Commit `Move app to server/, web/, mcp/ as ES modules; static route for web/`.

### Task 4: Extract config, state store, persistence

**Files:** `server/config.js`, `server/store/state.js`, `server/store/persist.js`, `server/store/restore.js`, `server/http/sse.js`; `server/main.js` shrinks.

**Interfaces — Produces:**
- `config.js`: `PORT, CLAUDE, REPO, HOME, WF_DIR, LOG_DIR, TRASH, IMG_DIR, TPL_GLOBAL, TPL_WF, IMG_TYPES, IMG_MAX, DEFAULT_MODEL, MODELS, RELAY, MCP_NAME = 'lookout', MCP_PREFIX = \`mcp__${MCP_NAME}__\`, ALLOWED, BASE_ARGS, logPath(id)`.
- `store/state.js`: the collections `agents, procs, links, workflows, waiting` (exported objects, mutated in place), `flags = { replaying, clock, closing }`, `seqs = { wf, agent }`, `scan = { visuals, docs, repos, changes, templates }`, `runs`; helpers `owned()`, `wfFolders(w)`, `newAgent(fields)`, `addItem(a, item)`, `updItem(a, i)`, `touch(a)`.
- `http/sse.js`: `clients`, `emit(patch)` (no-op while `flags.replaying`), `snapshot()`.
- `store/persist.js`: `save(wfId)`, `flush()`, `writeAtomic(file, v)`, `readJSON(file)`, `wfFile(w)`.
- `store/restore.js`: `restore({ onLine, asksEnd })`.

- [ ] Move code; replace reassigned `let`s with fields of `flags`/`seqs`/`scan`.
- [ ] `npm test` green; commit `Extract config, state, persistence, restore`.

### Task 5: Agents: reducer, process lifecycle, delivery, permissions

**Files:** `server/agents/labels.js` (`toolLabel`, `parseToolLabel`, `askWhat`, `clip`, `rel`), `server/agents/reducer.js` (`onEvent`, `onPoc`, `onLine`, `builtinFor`), `server/agents/process.js` (`spawnAgent`, `resumeAgent`, `interruptAgent`, `stopAgent`, `childEnv`, `mcpConfig`, `fetchCommands`), `server/agents/delivery.js` (`content`, `write`, `deliver`, `next`, `onIdle`, `saveImages`), `server/agents/permissions.js` (`askAdd`, `askEnd`, `asksEnd`, `permit`), `server/agents/actions.js` (`createTop`, `createFork`, `relay`, `connect`, `pickModel`), `server/agents/index.js` (composition: wires reducer side effects `{ emit, save, place, deliver, onIdle, setCommands }`; restore gets the inert set).
- Test: `test/agents/labels.test.mjs`, `test/agents/replay.test.mjs`.

- [ ] Write `labels.test.mjs`: `toolLabel` for Bash/Edit/Write/Agent/`${MCP_PREFIX}send_to` matches strings in `golden/state.json`; `parseToolLabel(toolLabel(name,input))` round-trips `{name, path}`; prefix length derived from `MCP_PREFIX` (no `slice(14)`).
- [ ] Write `replay.test.mjs`: after restore, fixture log files are byte-identical (hash before/after) and no child process was spawned (`CLAUDE_BIN` pointing at a script that touches a marker file; marker absent — the only exception is `fetchCommands`, given its own marker name via argv check).
- [ ] Run: labels test fails (module missing).
- [ ] Move code; visuals/changes scanners use `parseToolLabel` instead of slicing item text. Restore receives side effects that throw if called (`write`, `spawnAgent`, `pocLine`) instead of relying only on `p.replay`.
- [ ] `npm test` green; manual agent run on 3199 as in Task 3; commit `Split agents: labels, reducer, process, delivery, permissions, actions`.

### Task 6: Features: git, repos, changes, files, visuals/docs, templates, tasks, render, settings

**Files:** `server/git/git.js` (`git`, `gitTop`, `gitLog`, `gitCommit`, `gitDiff`, porcelain parsers), `server/repos/repos.js`, `server/changes/changes.js`, `server/files/files.js` (+ `outline.js`: ctags/yaml, `init()` doing CTAGS detection), `server/visuals/visuals.js` (visuals + docs scan, `writers`), `server/templates/templates.js`, `server/tasks/tasks.js` (+ `tasksjson.js` pure: `jsonc`, `taskVars`, `taskLabel`, `argOf`, `shq`, `tasksSpan`), `server/render/{markdown.js,diff.js,pages.js,csp.js}` (`csp.js` keeps the highlight.js hash + pinned URL), `server/settings.js` (`commands`, `editor`, `setCommands`, `setEditor`, `openInEditor`, `init()`), `server/poll.js` (`pollFiles`; repos before changes).
- Test: `test/unit/{tasksjson,markdown,diff,git-parse,outline,hues}.test.mjs`.

- [ ] Per feature: write its unit tests against the pure functions (expected values taken from current behavior on small inputs), move code, `npm test` green, commit `Extract <feature>`. One commit per feature.

### Task 7: HTTP router; main.js is only bootstrap

**Files:** `server/http/router.js` (`route(method, pattern, handler)` table, `body`, `json`, error→status mapping), each feature exports `routes` (array of `[method, pattern, handler]`), `server/main.js` = mkdirs → `settings.init()` → `outline.init()` → `restore` → default workflow → `pollFiles` → `fetchCommands` → intervals → listen → shutdown hooks.

- [ ] `npm test` green (routes golden unchanged); main.js < 100 lines; no feature imports `server/http/router.js`.
- [ ] Commit `HTTP router with per-feature routes; main.js bootstrap only`.
- [ ] **Land batch B**: freeze check, fast-forward, owner restarts 3100 immediately (before spawning agents), reloads tabs.

## Batch C — UI (land + restart after Task 10)

### Task 8: UI check tool

**Files:** `tools/ui-check.mjs`, `package.json` script `check:ui`.

**Interfaces — Produces:** `node tools/ui-check.mjs` starts a fixture server via `test/helpers/server.mjs`, loads `/` in headless Chromium (resolved from `~/Library/Caches/ms-playwright` through the npx-cached `playwright` package; exits with a clear message if missing), fails on any `pageerror` or console error, asserts `window.__flossBooted === true` and that `#flow` and `#chats` are non-empty, then clicks: open an agent box, switch workflow, toggle theme, resize to 400px; repeats in dark mode.

- [ ] Add `window.__flossBooted = true` at the end of the inline script in `web/index.html`.
- [ ] `npm run check:ui` passes on the current single-file UI; commit `UI smoke check in headless Chromium`.

### Task 9: CSS into files

**Files:** `web/css/{theme,base,layout,chat,composer,flow,blocks,graph,files,dialog}.css` per the UI map sections; `web/index.html` links them in the original order.

- [ ] Move CSS verbatim; collapse the duplicated dark token block to one definition shared by `@media (prefers-color-scheme: dark) :root:not([data-theme=light])` and `[data-theme=dark]` with identical computed colors.
- [ ] `check:ui` green; screenshot light/dark at 1280 and 400px before vs after, pixel-compare equal; commit `Split CSS into files`.

### Task 10: JS into modules

**Files:** `web/js/main.js` (entry: imports in the original registration order, bootstrap, sentinel), `web/js/state.js` (`S`, `UI`, `apply(patch)`, `live`, `curWf/setWf/curChats/setChats/curPhase/inWf`), `web/js/util/{dom.js,format.js,store.js,net.js,md.js,icons.js}`, `web/js/router.js` (`on(act, handler)`, one delegated `click` listener dispatching `data-act`), `web/js/render.js` (`render(now)`, `paint()`, scroll/focus preservation, registry `paintable(name, fn)`), block modules `web/js/blocks/{flow,chats,conversation,composer,docs,repos,tasks,changes,graph,files,favs,floating,layout,dialogs,workflows,phases}.js`, `web/js/sse.js`.

**Rules:** each block module exports its HTML/paint functions and registers its own `data-act` handlers and other listeners at import; reassigned shared `let`s live as properties of an exported object (e.g. `drag.blk`, `ui.raf`) — no reassigned exported bindings; `web/index.html` keeps one `<script type="module" src="/js/main.js">`.

- [ ] Extract in this order, `check:ui` green and a manual click-through of the moved block after each, one commit per step: util+state → render+router (switch cases moved to `on()` registrations in place) → blocks one by one → sse+main.
- [ ] Final: no inline script left; `grep -c "case '" web/js/router.js` is 0.
- [ ] **Land batch C**: freeze check, fast-forward, owner restarts 3100, reloads tabs.

## Batch D — Floss (land with cutover)

### Task 11: Rename to Floss

**Files:** everything with Lookout/POC in names or copy: `server/config.js` (`MCP_NAME='floss'`, env `FLOSS_PORT/FLOSS_HOME/FLOSS_MODEL`, store `~/.floss`), `mcp/relay.js` (`FLOSS_AGENT`, `FLOSS_PORT`), UI title/copy, `package.json` (`name: floss`, scripts `start`, `restart`, `test`, `check`, `check:ui`), `tools/restart.sh` (was `poc-restart.sh`), `.vscode/tasks.json`, `README.md`, `CLAUDE.md` (rewritten for Floss: layout, run, verify-before-handback), `docs/`. Not: log type `'poc'`, `prototype/`.
- Create: `web/js/migrate-storage.js` — runs first in `main.js`: for each `lookout.*` key with no `floss.*` counterpart, copy value to `floss.*` with old repo path → new repo path, recompute md5(path)-based ids for rewritten paths, then delete the `lookout.*` key; idempotent.
- Test: `test/unit/migrate-storage.test.mjs` (pure function `migrateStorage(entries, oldRepo, newRepo) -> entries` with seeded keys incl. `lookout.fx`, `lookout.favs`, `lookout.pins`, `lookout.varch`, `lookout.gRepo*`, existing `floss.*` not overwritten); fixtures and goldens regenerated with `mcp__floss__`, diff reviewed to contain only the rename.

- [ ] Tests first, then rename; `npm test`, `check:ui` green; commit `Rename Lookout to Floss`. (Not landed until Task 12.)

### Task 12: Migration script and cutover

**Files:** `tools/migrate-to-floss.mjs`, `test/migrate.test.mjs`, `docs/cutover.md`.

**Interfaces — Produces:** `node tools/migrate-to-floss.mjs [--dry-run] [--home <dir>] [--claude <dir>] [--repo <path>] [--new-repo <path>]` (defaults: `~`, `~/.claude`, `~/projects/lookout`, `~/projects/floss`). Steps per spec §Cutover 0–6: refuse if 3100 listens or a `claude` process cwd is under the repo (`lsof`); remove worktree; backup once (`~/.lookout-backup-<date>.tgz`, `~/.claude.json.bak-<date>`), never overwrite on re-run; JSON-aware boundary-safe rewrite (old repo path only when followed by `/`, `"`, or end; `mcp__lookout__` → `mcp__floss__`; `~/projects/lookout` spellings too) in workflows, logs (incl. `trash/`), Claude session transcripts, `history.jsonl`; move store to `~/.floss/<new slug>/` and `~/.lookout/templates` to `~/.floss/templates`; move every `~/.claude/projects/-Users-serhiip-projects-lookout*`; atomic edit + re-read of `~/.claude.json` (project entry copied, `githubRepoPaths` updated); grep Claude settings files for `mcp__lookout`/old path and report; rename the folder; print `gh repo rename floss` and `git remote set-url` for the owner. Dry run prints every action with per-file counts.

- [ ] Write `migrate.test.mjs` on a temp tree (fake home + fake `.claude` + fake repo): dry run changes nothing; real run produces expected tree; second run is a no-op; `/Users/x/projects/lookout-old` is not rewritten; a log with `mcp__lookout__send_to` restores under the Floss server with the right label.
- [ ] Implement; tests green; run `--dry-run` against the real home and review the output with the owner.
- [ ] Commit `Migration script and cutover guide`. Land batch D (fast-forward). Owner: stop 3100, `node tools/migrate-to-floss.mjs`, `cd ~/projects/floss && npm run restart`, open http://localhost:3100 (origin unchanged), reload tabs.
- [ ] Follow-up commit after the owner opened Floss once: delete `web/js/migrate-storage.js` and its call/test.
