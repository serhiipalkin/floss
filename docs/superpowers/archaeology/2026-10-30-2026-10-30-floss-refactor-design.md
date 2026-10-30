# Floss refactor Code Archaeology

Spec audited: `docs/superpowers/specs/2026-10-30-floss-refactor-design.md`. Code read: `poc/server.js` (1622 lines, CommonJS), `poc/index.html` (2296 lines, one classic `<script>`), `poc/mcp-relay.js`, `tools/check.js`, `tools/poc-restart.sh`, `package.json`, `.vscode/tasks.json`, the real store `~/.lookout/-Users-serhiip-projects-lookout/` (33 agent logs, wf-4/wf-5), and jsdom 24.1.3 source in `node_modules`.

V-memory: prompt carried 8 hits; they are the spec itself, CLAUDE.md and a recon note. A second search ("poc server split modules rename restore replay logs") returned only the spec. No prior archaeology audit exists (`docs/superpowers/archaeology/` was empty; no `_knowledge-base/`). Nothing recalled contradicts the code.

Not verifiable from here (Bash is clamped to git/V-memory commands; Context7 tools are not present in this session): Node version (no `engines`, no `.nvmrc`), the contents of `~/.claude/projects/` (Glob found no `*lookout*` entry, so the session-folder layout the spec's step 3 relies on is unconfirmed), `~/.claude.json`, the user's `~/.claude/settings.json` rules. These are listed as unknowns, not assumed.

## 1. Matrix

The refactor has no feature matrix of its own; the dimensions that the existing code branches on and that a split can silently collapse are:

| Dimension | Values | Where it branches | Spec covers? |
|---|---|---|---|
| Agent kind | `top`, `fork`, `builtin` | `resumeAgent` (builtin throws), `owned()`, `relay`, `connect`, `createFork`, restore (builtin rebuilt from parent's log, orphans dropped), `deleteWorkflow` (builtin has no log) | partly: "agents/" only |
| Process mode | live stdout, replay (`p.replay` + global `replaying`), queued/waiting | `emit`, `save`, `setCommands`, `session_title_changed`, `onIdle`, `clock`, `place` | yes, goal is structural; guard points listed in section 2 |
| Workflow folders | `dirs` empty (falls back to `[REPO]`) / set | `wfFolders`, `spawnAgent` cwd, `roots()`, `scanVisuals`, `scanDocs` (`repo: root === REPO`), UI `foldersOf` | no: the fallback ties data to REPO, which the cutover changes |
| Agent `cwd` | unset (legacy, treated as REPO) / set | `spawnAgent`, `onEvent` init, `place` | no |
| Item `k` | text, tool, spawn, note, user, msg, ask, ... | reducer, `writers()`, `scanChanges`, UI `itemText`/render | spec names only the `toolLabel` contract |
| Theme | OS-dark, explicit `data-theme=dark`, explicit `light` | `index.html:28-50` (two copies of the dark tokens), toggle at `:1981` | partly: "defined once" |
| Origin | `http://localhost:3100` | browser localStorage is per origin | no |
| Log line type | raw CLI events, `{type:'poc', subtype: spawn/stdin/interrupt/stderr/permit/exit}` | `onLine` -> `onPoc` / `onEvent` | no |

Cells tested today: none (no tests exist; `tools/check.js` exercises only `prototype/index.html`).

## 2. Shared State

**`replaying` (module `let`), `clock` (module `let`), `p.replay` (per-process).** Set: `replaying=true` only inside `restore()` lines 1563-1590; `clock` set in `onLine` when `p.replay`, reset to null per agent and after. Read by: `emit` (:109), `save` (:139), `onEvent` commands (:389) and `session_title_changed` (:405), `onIdle` via `p.replay` (:361), `place` and `addItem` via `clock` (:115, :660). Replay safety today is therefore split over two flags in seven places, not "one `p.replay` check". Nothing in replay can write stdin because `pocLine`/`write`/`deliver` are never reached except through `onIdle` (guarded). `restore()` also intentionally persists before `replaying=true` (hue assignment, `save(w.id)` :1562) and after (`dropped` workflows :1591). A structural no-op sink must keep those two intentional writes.

**`REPO`, `HOME`, `WF_DIR`, `LOG_DIR`, `TRASH`, `IMG_DIR`, `TPL_*`.** `REPO = path.resolve(__dirname, '..')` (:18) and `HOME = <POC_HOME or ~/.lookout>/<REPO with non-alphanumerics -> '-'>` (:21). Used at 16 sites in `server.js`: spawn default cwd, `wfFolders` fallback, `rel()` (strips `REPO + '/'` from every tool label at replay time), `scanDocs` (`path.resolve(REPO, p)`), `scanChanges`, `cleanDirs`, snapshot `repo`. `TPL_GLOBAL` is outside the slug (`<home>/templates`). Consequence: the data directory is a function of the checkout path. A worktree instance (spec: builder verifies on a second instance) reads `<FLOSS_HOME>/<worktree-slug>/`, never the main checkout's data; copying real data into a scratch home only works if the folder is named with the worktree's slug.

**`S` and `live` (page).** `S` is reassigned wholesale in `apply` on `snapshot` (:2264); `live` is assigned in `es.onopen/onerror/onmessage` (:2288-2290) and read in `paint` (:1544, :1562). Both are `let` at `index.html:479`. The spec says `live` is undeclared; it is declared (`let S = {...}, live = false;`). Only `layoutPaint` declares a shadowing `const live = $('#live')` (:1573). That "fix on the way" is a no-op and the real module problem is different: ES module importers cannot assign an exported `let`, so `S`, `live` and nine more reassigned page globals need an owner (see finding 14).

**Drag/transient page `let`s.** `shown` (:552), `vfFitted` (:1416), `raf` (:1518), `dragBlk`, `dragChat`, `paintLater` (:2019), `dragTask` (:2076), `dragImg`, `dragRef` (:2101), `dragArr` (:2145), `dragCol` (:2179), `dragRow` (:2203). Written in the drag handlers, read by `paint()` (`dragChat` :1531, `dragTask` :1545) and by `openDlg` paths. Set in listeners that live in the "events" region; read in the render region.

**`wfSeq`, `seq`.** Reassigned in `newWorkflow`, `createTop`, `createFork`, `restore`; persisted in `index.json` by `flush`. Must stay one owner; `restore` raises them above every id on disk.

**`commands`, `editor`.** Loaded at module load from `commands.json` and `settings.json` (:73-75), mutated by `setCommands` and `setEditor`, sent in every snapshot.

**`CTAGS`.** Detected at load (:858-860) by `execFileSync` with a 2 s timeout per PATH entry that has a `ctags`; this is a synchronous startup cost, and the result is a module constant read by `fxOutline`.

**Module-level scan caches.** `visuals`, `docs`, `repos`, `changes` (:604), `tcache`, `places` (:656, rebuilt only by replay), `divs`, `gitSt`, `findCache`, `runs`, `templates`. `places` is written by the reducer (`place`, `toolPlaces`) and read by `scanRepos`; that is an agents-to-repos dependency the spec's `agents/` vs `git|repos|changes/` split must route through the store.

## 3. Sibling Code

**`pocLine` / `onPoc` (:264-295)** is the model for "side effects passed in": live path is `pocLine` (append to log, then `onPoc`), replay path is `onLine -> onPoc`. The chat is reproduced from the log, so any new log line type must be handled in `onPoc` and survive replay. Entry gate: `ev.type === 'poc'` (:302). Latent: unknown `type`s fall to `onEvent` and are dropped silently.

**`tools/check.js`** (the only existing test): CommonJS (`require('jsdom')`, `__dirname`), hardcodes `path.join(__dirname,'..','prototype','index.html')`, calls `process.exit`. Moving it into `prototype/` breaks that relative path and, if root `package.json` gets `"type": "module"`, makes the `.js` file ESM and breaks `require`. It never loads `poc/index.html`, so the live page has had no automated check at all.

**`tools/poc-restart.sh`** (called by `npm run poc:restart`, which `.vscode/tasks.json` exposes as the "Restart POC server" task, which the owner runs from the Tasks block inside the running server): hardcodes `node poc/server.js`, `poc/logs/server.log`, default `POC_PORT` 3100, and kills whatever listens on that port. With no env set it stops the owner's server, which the spec forbids for the builder.

**GET `/` handler (:1418-1421)**: `fs.createReadStream(path.join(__dirname,'index.html')).pipe(res)` with no `'error'` handler. If the file is missing the stream emits an unhandled `'error'` and the process dies. This is also the only static route; there is no handler for any other asset.

**Hidden contract, `toolLabel`** (:381): produces `` `${name} ${rel(v)}` `` (plus ` in <path>` for Grep) and, for relay tools, `name.slice(14)`. Consumers that parse that text back: `writers()` (:614, `it.text.slice(it.name.length + 1)`), `scanChanges` (:758, same slice), `scanDocs`/`scanVisuals` through `by[rel(file)]`, and UI `itemText` (:601). The output also depends on `REPO` at replay time. `slice(14)` is the length of the literal `mcp__lookout__`; `mcp__floss__` is 12 characters, so a search-and-replace of the name without touching the 14 turns `send_to` into `nd_to`.

**Latent bugs in code the refactor will carry**
- Cross-site POST: `body()` parses JSON whatever the `content-type` is; only `/api/tasks/*` and `/api/edit(or)` reject non-JSON (:1466, :1486). `POST /api/agents`, `/api/workflows`, `/api/agents/:id/send`, `/api/relay`, `/api/editor`, `/api/pick-folders` accept a `text/plain` simple request from any web page. There is no Host or Origin check either. The spec's `http/` layer is where this would be fixed; "fixed latent bugs ... called out in its commit" permits it, but it changes behaviour, so it must be a deliberate separate commit.
- `restore()` for a built-in whose parent has no history keeps it; `agents[a.owner].noHistory` guard at :1577 is correct but untested.
- `fetchCommands()` (:183) spawns the real `claude` at every start with the default model; it runs from `pollFiles/fetchCommands` at module load (:1599-1600).
- `deleteWorkflow` calls `newWorkflow('First workflow')` when the last one goes, using `wfSeq`.

## 4. External APIs

Context7 is not available in this session (no `*context7*` tools in the list), so nothing here is from live docs; the sources are the repo's own record and the installed code.

| API | What the code relies on | Source of the contract |
|---|---|---|
| `claude` CLI, `-p --input-format stream-json --output-format stream-json --verbose --forward-subagent-text --permission-prompt-tool stdio --setting-sources user,project,local --strict-mcp-config --mcp-config <json> --session-id / --resume [--fork-session] --add-dir` | session lookup by cwd; `control_request initialize`, `can_use_tool`, `interrupt`; `mcp__<server>__<tool>` naming; `--strict-mcp-config` makes a missing relay silent | `poc/README.md` ("checked against `claude --help` on 2.1.306"); unverified against the current CLI |
| MCP over stdio | `initialize`, `tools/list`, `tools/call`, `ping`; `serverInfo.name: 'lookout'`; server key in `--mcp-config` is `lookout` | `mcp-relay.js`; tool names derive from the key, so the key rename is what changes `mcp__lookout__*` |
| jsdom 24.1.3 | **does not run `<script type="module">`**: `HTMLScriptElement-impl.js:150-156` returns when the script type is not `classic` ("TODO: implement modules"). External CDN scripts are not fetched either (no `resources: 'usable'`) | `node_modules/jsdom` source, confirmed |
| `node:test` | runner for `npm test` | Node version unknown; no `engines` field |
| `git` | `status --porcelain=v1 -z`, `rev-list --left-right --count`, `ls-files -z`, `diff-tree`, `worktree` layout files read directly (`gitdir:`, `commondir`) | `server.js` 675-713; reads `.git` files by hand |
| macOS `osascript` | folder picker (`pickFolders`), server-machine only | :588-598 |
| Claude Code on-disk layout | `~/.claude/projects/<cwd with non-alphanumerics -> '-'>/` holds sessions; `--resume` finds a session by the process cwd | spec step 3; **not confirmed on this machine** (Glob of `~/.claude/projects/*lookout*` returned nothing) |

## 5. Regression Surface

| Path that works today | If the refactor breaks it |
|---|---|
| Restore from logs (`restore`, `onLine`, `onPoc`, `onEvent`) | every workflow opens with empty or wrong chats; cost: all history |
| Log append and `type:'poc'` lines | new logs unreadable by restore; old logs unreadable by new code if the discriminator is renamed |
| Atomic debounced save (`save`/`flush`/`writeAtomic`), `index.json` counters | duplicate agent/workflow ids, or lost metadata after a crash |
| Process cycle spawn -> onLine -> onIdle -> deliver -> resume | agents hang, messages queue forever, forks never report to the parent |
| Permission prompts (`askAdd`/`permit`) | turns block forever waiting for Allow |
| `send_to` relay and MCP server key | agents lose inter-agent messaging with no error (`--strict-mcp-config`) |
| Changed files / Docs / Visuals scanners (parse `toolLabel` text, depend on `REPO`) | files lose their writer or vanish from the lists |
| Repos and git graph (hand-parsed `.git`, ids are md5 of path) | graph blocks point at ids that no longer exist |
| Tasks block (`.vscode/tasks.json`, `runTask`, `saveTasks`) and "Restart POC server" | the owner can no longer restart from the UI; a running restart script kills its own parent |
| `GET /` serving, SSE `/events`, snapshot + patch types | blank page, or a page that gets no live updates |
| Page: `paint()` focus/caret/scroll preservation, rAF batching, block moves, floating panel | typing loses caret; layout resets |
| Per-workflow layout in localStorage (`PER_WF` keys with `@wf-N` suffix) | the owner's layouts are gone |
| Image upload (`saveImages`, `/images/<sha>`) and templates (`TPL_GLOBAL`, `TPL_WF`) | attached images 404; templates not found after data-dir move |
| Shutdown (`SIGTERM` saves, children get `by:'server'`) | agents show "error" instead of "Stopped with the server" |
| `npm run check` (prototype) | prototype stops being verifiable |

## 6. DRY Findings

- Theme tokens: dark values exist twice in `index.html` (`@media (prefers-color-scheme: dark){:root:not([data-theme="light"])...}` :28-39 and `:root[data-theme="dark"]` :40-50). Plain CSS cannot define them once with those two selectors; the three-state toggle (:1981: explicit dark, explicit light, or follow the OS) must be kept whatever the mechanism.
- The server also carries three separate palettes inside JS strings for the pages it renders itself: `DOC_VARS`/`DOC_CSS` (:1074), `FX_CSS` (:1092), `DIFF_CSS` (:1153). They use `prefers-color-scheme` only (they ignore the page's toggle). These are not the page's tokens and cannot share `theme.css` unless the server serves it; today they also repeat the same light/dark pair three times through `DOC_VARS`.
- `escH` (server, :1025) vs `esc` (page, :443) differ (`'` escaped on the server only). Different environments; do not merge blindly.
- `git` exec wrapper (:776) is one function used by repos, changes, files and the graph (matches the spec's `git/`).
- Two `readdirSync` helpers (`ls` in `scanVisuals` :624 and `scanTemplates` :957) and two path-resolve idioms for "file under a root" (:807 vs :919); candidates for one helper.
- Empty-body POST guard repeated by hand at two sites (:1466, :1486).
- `JSON.stringify(a) !== JSON.stringify(b)` change detection repeated for repos, changes, visuals, docs, templates.
- Page: `store.set('lookout.X', ...)` appears about 30 times with the literal prefix; `lookout.` also appears in comments and in `window.open` target names (`lookout-visual-<id>`).

Decision for the plan: extend (one `config` constant for the prefix and the MCP key); do not add a third copy of any palette.

## 7. Design constraints for the spec

Non-negotiable. Each cites the finding above.

1. **The smoke check cannot be jsdom-on-module-scripts.** jsdom 24.1.3 silently skips `type="module"`; a check that loads `web/index.html` would pass with zero scripts executed. The plan must state how the UI is actually executed (for example a headless browser as the owner already uses, or a Node test that imports the pure modules, or an explicit assertion in the check that a known global effect happened) and must make the check fail when no script ran.
2. **Do not claim the `live` fix.** `live` is declared (`index.html:479`). Replace it with the real module hazards: reassigned exported `let`s (`S`, `live`, `dragBlk`, `dragChat`, `paintLater`, `dragTask`, `dragImg`, `dragRef`, `dragArr`, `dragCol`, `dragRow`, `shown`, `vfFitted`, `raf`) need an owner object or setters; strict mode applies to the whole page code, so every implicit global must be found by running the page, not by reading.
3. **The click `data-act` router is one of ~50 global listeners.** Drag/drop (7+ `dragover`, 6+ `drop`, 6+ `dragstart`, 6+ `dragend`), `pointerdown` resizers (3), `keydown`, `input`, `change`, `paste`, `dblclick`, `mousedown`, two `click` listeners (focus helper first, router second). Registration order is execution order; modules must preserve it or document each reorder. Their shared drag state is read by `paint()`.
4. **Static assets need a route.** The server serves only `GET /` and fixed API paths. `web/js/*.js` must be served with a JavaScript MIME type (module scripts reject others) and `web/css/*`; the route must reject `..` and must not collide with `/api/`, `/files/`, `/visuals/`, `/docs/`, `/templates/`, `/images/`, `/events`. All page URLs are absolute (`/api/...`), so the page can stay at `/`.
5. **Do not remove or move `poc/index.html` and `poc/mcp-relay.js` from `main` while the owner's 3100 server (old code) is running.** A missing `index.html` crashes it (unhandled stream error, `GET /` has no error handler) and a moved relay is silently dropped for every agent spawned or resumed after that (`--strict-mcp-config`). Each batch point must be "fast-forward, then the owner restarts", and `npm run poc:restart` plus the "Restart POC server" task must still start the new entry at every batch.
6. **`main` is not frozen.** The owner's agents commit to `poc/server.js` and `poc/index.html` regularly (8 commits touching them in the recent log, the latest two days before this audit). A worktree branch that splits those files cannot fast-forward and cannot be rebased mechanically. The plan needs an explicit policy (freeze during server-split and UI-split steps, or a per-batch port of intervening commits) and a pre-batch check that `main` has not moved.
7. **The characterization harness must run the server as a process.** `server.js` has load-time side effects: mkdirs, `restore()`, `pollFiles()`, `fetchCommands()` (spawns the real `claude` CLI), `server.listen`, timers, signal handlers, `CTAGS` detection. It cannot be imported. The harness must: set the port and home env, set `CLAUDE_BIN` to a stub (`fetchCommands` otherwise runs the real CLI at each start), place fixtures in `<home>/<slug of the checkout path>/{workflows,logs,index.json}`, rewrite the absolute repo path inside the fixtures to the checkout under test (`rel()`, `place`, `scanDocs` depend on it), and snapshot `/api/state` (agents with items, links, workflows). Snapshot `/events` fields `visuals|docs|repos|changes` depend on the real file system and git state and must be excluded. Normalize `item.at` (falls back to `Date.now()` when `clock` is null, notably for queued items added at the end of restore), `usage`, and mtimes.
8. **`REPO` is derived in one place and is asserted.** `path.resolve(__dirname,'..')` is only correct for a file directly under `server/`. A `config.js` nested deeper silently changes `REPO`, therefore `HOME` (slug), therefore the app opens with no data. Add a test that `REPO` equals the repo root and that the slug function matches the current directory name algorithm.
9. **ESM conversion points**: `require` (top and inline `require('child_process')` at :860 and :867), `__dirname` (:18, :35, :1420), `process.exit` in the relay and check. `"type": "module"` in the root `package.json` also changes `mcp-relay.js` (CJS, `require`) and `tools/check.js` (CJS); either rename those to `.cjs`, convert them, or use `.mjs` for the new code. The plan must pick one before step 3.
10. **Keep the log discriminator `type:'poc'` and its subtypes (`spawn`, `stdin`, `interrupt`, `stderr`, `permit`, `exit`) and the identifiers `pocLine`/`onPoc` semantics.** The rename sweep (`poc` -> `floss`) must not touch them: existing logs and live logs both carry them and restore dispatches on them. (Renaming internal function names is free; the string `'poc'` is data.)
11. **`toolLabel` prefix handling must be derived, not counted.** Replace `name.slice(14)` with a constant-derived slice at the same commit that changes the MCP key; the key lives in `ALLOWED` (:42), `mcpConfig` (:168), `toolLabel` (:382), `connect` text (:520), `createTop` prompt (:490), the relay (`serverInfo.name`, `LOOKOUT_AGENT`, `LOOKOUT_PORT`, descriptions), and `"The user denied this in Lookout"` (:556). One shared constant, no second copy.
12. **The shared `toolLabel` format must be a single exported pair (format and parse)**: `writers()`, `scanChanges`, and the UI's `itemText` read the text back with `name.length + 1` slicing. Include the Grep ` in <path>` suffix and the `rel()` stripping in the contract, and test it against a recorded line.
13. **Migration of logs/JSON must cover more than the absolute repo path.** Real logs also contain `~/projects/lookout` (9 lines in 4 logs: agent-21, 25, 27, 33), which `place()` expands with `os.homedir()`; the Claude project slug `-Users-serhiip-projects-lookout` (in agent-12 and others); `mcp__lookout__` (441 occurrences, 33 files incl. trash); and `"cwd":"/Users/serhiip/projects/lookout"` in every init line. The script must handle each, anchor the path match so a sibling like `/Users/serhiip/projects/lookout2` is not rewritten (none found today), cover `trash/` and global `templates/*.json` (`from` holds an absolute visual path), and leave `images/` byte-identical.
14. **Claude Code's own session files keep the old tool and prompt text.** Resumed agents have `mcp__lookout__send_to` and "[Lookout: you are ...]" in their history while the new process only offers `mcp__floss__*`. Decide explicitly: rewrite the session transcripts during step 3 too, or document that resumed old agents may call a tool that no longer exists. The spec currently moves the folder and says nothing about its contents.
15. **Step 3 of the cutover is a prefix, not an exact folder.** Claude Code creates a project folder per cwd; agents started from a subfolder or a linked worktree of the repo have their own slug-prefixed folders. List `~/.claude/projects/-Users-serhiip-projects-lookout*` and move all that share the prefix, and report any that do not. The existence and naming of these folders is unverified here and must be confirmed by the dry run.
16. **localStorage migration has three cases the spec misses.** (a) Origin: keys are per origin, so the default port must stay 3100 (spec only says `FLOSS_PORT` exists); if the default changes, every key is lost. (b) Values that are md5 ids of absolute paths: `lookout.varch` and `lookout.pins` (docs and visuals ids, `fileId` = md5 of the file path), `lookout.gRepo*` (repo ids = md5 of the checkout top), `lookout.favs` ids for docs/visuals/repos. A path rewrite does not fix these; the server would have to supply old-to-new id pairs (it can compute both) or those states are lost. (c) Object keys that hold the path: `lookout.fx` keys are `${root}\n${path}`; keys carry an `@wf-N` suffix; `lookout.lay.p@wf-N` style keys. Rename by prefix, then rewrite keys and values.
17. **The data directory slug is part of the migration, and the migration script must run with the repo at the old path.** `HOME` is derived from `REPO` at server start, so the new server (new folder) reads `~/.floss/-Users-serhiip-projects-floss/` and nothing else; step 1 and step 4 are one atomic outcome. Dry run must print the old and new slug, and must refuse if the destination exists with different content.
18. **Linked worktrees break when the repo folder is renamed**: each worktree's `.git` file points at `<old repo>/.git/worktrees/<name>`, and the main repo records the worktree's absolute path. The builder's worktree (and any agent's `git worktree add` seen in the Repos block) must be removed or repaired (`git worktree repair`) in the cutover. The same applies to `core.worktree`, hooks, and any absolute path in `.git/config`.
19. **`npm run check` must be defined unambiguously.** The spec uses it as the prototype's check (step 1) and as a Floss script (rename section) and in per-step verification. State what it runs after step 1 (prototype jsdom check) and what `npm test` runs (node:test), and where the UI check lives.
20. **`CLAUDE.md` and `README.md` stay at the repo root.** The spec's layout block lists them under `docs/`, but Claude Code loads `CLAUDE.md` from the working directory root; moving it stops every agent (including the owner's) from reading the project rules. `.claude/settings.json` (Figma permission) and `.vscode/tasks.json` also stay.
21. **Replay safety must keep the two intentional writes in `restore()`** (hue assignment before replay, `dropped` save after) and the global `emit` suppression for `conversation_reset`, `setCommands`, and `session_title_changed`. A no-op "replay effects" object has to cover emit, save, setCommands, title change, spawn, write, log append, and `deliver`; `onIdle`'s `p.replay` early return (which prevents result delivery from a fork to its parent) is also one of its members.
22. **Dependency directions the spec must resolve before splitting**: `place`/`toolPlaces` (repos) are called from the reducer (agents); `useTemplates` is called from `createTop` and `/send` (agents -> templates); `deleteWorkflow` moves `TPL_WF/<wf>` (workflows -> templates); `roots()`/`wfFolders` feed visuals, changes, files, tasks, and `openInEditor`; `pollFiles` aggregates visuals/docs/repos/changes/templates and is the one place that emits those patches; `git()` is defined mid-file (:776) and used earlier by function declarations only.
23. **Server-host assumptions that the PWA/tablet goal cares about (inventory only, no change in scope)**: `pickFolders` (osascript, macOS, server-side dialog), `openInEditor` (spawns an editor on the server host), UI path display `d.replace(/^\/Users\/[^/]+/, '~')` (:984) and the `^\/(?:Users|home)\/[^/]+` home regex (:639), `mentionOf` using `S.repo + '/'`, the server binds `127.0.0.1` only.
24. **The restart script and `.vscode/tasks.json` are one contract**: task `Restart POC server` -> `npm run poc:restart` -> `tools/poc-restart.sh` -> `node poc/server.js`, `poc/logs/server.log`. They change together, in the commit that changes the entry point, and the script must default to the port of the instance being restarted rather than hardcoded 3100 behavior when the builder uses another port (it already honors `POC_PORT`).
25. **Fixtures**: init lines in real logs carry the tool list, plugin and memory paths, cwd and the user's home path, and user/assistant text is private chat. Synthesize or trim; do not copy a `~/.lookout` log verbatim into `test/`.

## 8. File Touch Map (for Phase 2 partitioning)

| File | Change | Flag |
|---|---|---|
| `package.json` | scripts (`check`, `serve`, `poc:restart` -> `start/restart/test/check`), `name`, possibly `"type"` | SHARED RESOURCE (every step touches it; `type` affects relay, check, tests) |
| `package-lock.json` | name field only if the package is renamed; no dependency change | SHARED RESOURCE (generated) |
| `.vscode/tasks.json` | task labels/scripts follow the npm scripts; also edited by the owner through the Tasks block at runtime | SHARED RESOURCE |
| `.gitignore`, `poc/.gitignore` | `logs/`, `last-run.jsonl`; new scratch dirs | SHARED RESOURCE |
| `CLAUDE.md`, `README.md` | rewrite for Floss; stay at root | SHARED RESOURCE (loaded by agents) |
| `docs/*.md` (concept, brainstorm, prototype-internals, data-sources, prior-art, roadmap, overview, decisions) | move prototype-only docs to `prototype/docs/`; `decisions.md` stays; cross-references in README, CLAUDE.md, overview.md | |
| `tools/check.js` -> `prototype/...` | path to `prototype/index.html`, CJS/ESM | |
| `tools/poc-restart.sh` | new entry path, log path, env names | SHARED RESOURCE (run by the Tasks block) |
| `tools/migrate-to-floss.*` | new; dry run default | |
| `poc/server.js` | split; do not delete from `main` before the owner restarts | SHARED RESOURCE (owner's agents edit it concurrently) |
| `poc/index.html` | split; same constraint | SHARED RESOURCE (same) |
| `poc/mcp-relay.js` -> `mcp/relay.js` | move + rename of env/name | SHARED RESOURCE (path baked into running server) |
| `poc/README.md` | move/rewrite | |
| `server/main.js` | bootstrap and shutdown ordering | SHARED RESOURCE (only place for ordering) |
| `server/config.js` | env, `REPO`, `HOME`, constants, MCP key | SHARED RESOURCE (read by every module; depth decides `REPO`) |
| `server/store/*` | state, mutators, persistence, restore | SHARED RESOURCE (all features read it) |
| `server/http/*` | router, static route, SSE | SHARED RESOURCE (route registry, order matters) |
| `server/agents/*` | process lifecycle, reducer, delivery, permissions, relay | |
| `server/git/*`, `files/*`, `tasks/*`, `templates/*`, `repos/*`, `changes/*`, `visuals/*`, `render/*` | feature folders | |
| `web/index.html` | module script tags, CDN `marked`/`DOMPurify` stay classic and before the module | SHARED RESOURCE |
| `web/js/state.js` | `S`, `UI`, `apply`, store/keys | SHARED RESOURCE (type-like; every block reads it) |
| `web/js/router.js` (name free) | click `data-act` dispatch and global listeners | SHARED RESOURCE (registry; order matters) |
| `web/js/*` per block | one module per block | |
| `web/css/theme.css` | tokens; three-state theme | SHARED RESOURCE |
| `web/css/*` | per section | |
| `test/*`, `test/fixtures/*` | harness, units, trimmed fixtures | |
| `docs/superpowers/**` | untouched by the app; `docs/superpowers/preflight/` is currently untracked | |
