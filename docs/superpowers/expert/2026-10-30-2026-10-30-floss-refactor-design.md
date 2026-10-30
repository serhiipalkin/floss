# Domain audit: Floss refactor design (Phase 1B)

Spec: `docs/superpowers/specs/2026-10-30-floss-refactor-design.md`. Date: 2026-10-30.

## 1. Domain(s) Identified

1. **claude-code-local-state**: how the `claude` CLI keys sessions, trust, prompt history and permission rules to absolute paths, and how MCP server names become tool and permission names. The cutover migration and the MCP rename sit here.
2. **browser-native-esm**: native `<script type="module">` with no bundler. Covers strict mode, module scope, MIME and caching, and localStorage origin scoping. It also covers jsdom, which cannot run module scripts.
3. **filesystem-rename-of-a-live-repo**: renaming a git checkout while processes, worktrees and caches point at it.

No regulatory domain applies. This is a single-user local tool with no PII processing beyond the owner's own chat logs.

## 2. Sources Consulted

- V-memory: the prompt block plus one search ("rename migration data dir claude resume sessions"). It returned only the spec itself and an unrelated recon. No prior decisions on migration.
- KB `docs/superpowers/expert/_knowledge-base/`: did not exist. Created (section 9).
- Trigger 0 recon: none for this topic. The only recon file, `docs/superpowers/recon/2026-10-13-brainstorm-board-visualization.md`, is unrelated.
- Local evidence (read 2026-10-30):
  - `poc/server.js` lines 21, 28, 42, 168, 203-216, 382, 401-404, 556, 1418-1420, 1602
  - `poc/mcp-relay.js` lines 7-8
  - `poc/index.html` line 474 onward (`lookout.*` keys)
  - `~/.lookout/` tree: 35 files contain `projects/lookout`, 2,582 occurrences in total
  - `~/.claude.json`: the project entry at line 4459 and `githubRepoPaths` `"serhiipalkin/lookout"` at line 4647
  - `~/.claude/history.jsonl`: 95 lines with `"project":"/Users/serhiip/projects/lookout"`
  - `~/.claude/projects/-Users-serhiip-projects-lookout/*.jsonl`: these carry `"cwd":"/Users/serhiip/projects/lookout"`
  - `~/.claude/sessions/*.json`: live session records that mention lookout
- Web (fetched 2026-10-30):
  - [Claude Code permissions docs](https://code.claude.com/docs/en/permissions): MCP rule syntax, `//path` absolute rules, `.claude/settings.local.json`
  - [anthropics/claude-code#33634](https://github.com/anthropics/claude-code/issues/33634) (2026-03-12): sessions keyed by absolute path, so a moved folder is orphaned
  - Search summary of the `.claude.json` write-race reports: [#29395](https://claudeissues.com/issue/29395-concurrent-processes-corrupt-claude-json-via-unsynchronized-read-modify-write), [#28988](https://claudeissues.com/issue/28988-race-condition-concurrent-sessions-corrupt-claude-json), [#73364](https://claudeissues.com/issue/73364-concurrent-sessions-clobber-claude-json-reverting-hastrustdialogaccepted-and-oth), [#29140](https://claudeissues.com/issue/29140-concurrent-sessions-corrupt-claude-json-via-write-race-windows) (Feb to Jul 2026). These are search-result mirrors; I did not open the threads.
  - [jsdom#2475 "Implement <script type=module>"](https://github.com/jsdom/jsdom/issues/2475): still open in 2026
  - [MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)
  - [MDN JavaScript modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)
  - [git-worktree man page](https://man.archlinux.org/man/git-worktree.1.en): `repair`
  - [GitHub: renaming a repository](https://docs.github.com/en/enterprise-cloud@latest/repositories/creating-and-managing-repositories/renaming-a-repository)
  - Node ESM docs ([esm.json v21.7](https://r2.nodejs.org/docs/v21.7.0/api/esm.json)): `import.meta.dirname` since v20.11.0 / v21.2.0 (search summary)
- Layer 3 (practitioner): the claude-code GitHub issue tracker is the practitioner channel here. Community tools for moving sessions exist (`cc-mv`, `claude-code-sessionutils` on PyPI). Their pages did not say what they migrate, so they are not used as evidence.

## 3. Domain Constraints the Brainstorm Probably Missed

**Claude Code local state (migration step 3/5)**

- **MUST** treat `~/.claude/projects/<slug>` as the only lookup key for `--resume`. The slug is the absolute cwd with every non-alphanumeric character replaced by `-`: on disk, `-Users-serhiip-projects-lookout`, matching `server.js` line 21's own `replace(/[^a-zA-Z0-9]/g,'-')`. A moved folder gets a new, empty project dir ([#33634](https://github.com/anthropics/claude-code/issues/33634)). The spec's step 3 is correct and necessary.
- **MUST** move every `~/.claude/projects/` dir whose slug starts with `-Users-serhiip-projects-lookout`, not just the exact one. The refactor's own worktree, and any `git worktree add` an agent makes inside the repo, produce sibling slugs. Today there is only one (globbed 2026-10-30), but the worktree this plan creates adds another if it sits under the repo folder.
- **MUST NOT** run the migration while any `claude` process is alive whose cwd, or any `--add-dir`, is under `~/projects/lookout`. That includes the owner's interactive Claude Code session and the builder agent. Checking only port 3100 is insufficient. Two reasons:
  - **(a)** A live session keeps appending to `~/.claude/projects/-Users-serhiip-projects-lookout/<id>.jsonl` and would re-create the old dir after the move, so the history splits.
  - **(b)** Claude Code rewrites the whole `~/.claude.json` with no locking. Multiple 2026 issue reports describe concurrent sessions clobbering or "corrupting" it and reverting `hasTrustDialogAccepted` ([#29395](https://claudeissues.com/issue/29395-concurrent-processes-corrupt-claude-json-via-unsynchronized-read-modify-write), [#73364](https://claudeissues.com/issue/73364-concurrent-sessions-clobber-claude-json-reverting-hastrustdialogaccepted-and-oth)). The step-5 edit can be silently overwritten by a running session.
  - The refusal check should look for `claude` processes (for example `lsof -c claude`/`pgrep`, with each process's cwd checked) and for `~/.claude/sessions/*.json` records that mention the repo.
- **MUST** write `~/.claude.json` atomically (temp file plus `rename`). Re-read and verify the new entry after writing.
- **SHOULD** also add `githubRepoPaths["serhiipalkin/floss"] = ["/Users/serhiip/projects/floss"]`. Today `~/.claude.json` line 4647 maps `serhiipalkin/lookout` to the old path. The spec only copies the `projects` entry.
- **SHOULD** rewrite `"project":"/Users/serhiip/projects/lookout"` in `~/.claude/history.jsonl`: 95 entries, the prompt up-arrow history per project. Back it up first. The spec omits it; without it the owner loses prompt recall in the new folder. Not data loss of record, so SHOULD.
- **MUST** grep for `//Users/serhiip/projects/lookout` absolute-path permission rules and for `mcp__lookout` rules. Check `~/.claude/settings.json`, `~/.claude/settings.local.json`, the repo's `.claude/settings*.json` and the `~/.claude.json` project entry's `allowedTools`. Per the [permissions docs](https://code.claude.com/docs/en/permissions), `//path` is "Absolute path from filesystem root", and MCP rules are `mcp__<server>__<tool>` or `mcp__<server>__*`. A rule naming `lookout` stops matching after the rename. Found today (2026-10-30): `allowedTools: []` and no `lookout` in `.claude/settings.json`. The script must still check, because "Allow, and don't ask again" (`server.js` line 556, `updatedPermissions`) can add rules before cutover.
- **MUST** rename the MCP server key in `mcpConfig()` (`server.js` line 168), `ALLOWED` (line 42), `toolLabel` (line 382 slices a fixed `14`, the length of `mcp__lookout__`) and the relay env vars together, in one commit. `mcp__floss__` is 12 characters, so a hard-coded `slice(14)` silently mislabels every `send_to` after the rename. Derive the length from the prefix.
- **Open lead, not verified:** Claude Code's own session transcripts contain `tool_use` blocks named `mcp__lookout__send_to`. The spec rewrites Lookout's logs but not Claude's transcripts. After the rename a resumed session has history with a tool name that no longer exists. I found no source saying whether the CLI or API rejects this. Verify on a scratch copy by resuming one migrated session that used `send_to`, before cutover. Do not hand-edit Claude transcripts unless that test fails.

**Path rewriting in data (migration step 2)**

- **MUST** rewrite paths with JSON-aware or boundary-aware matching. Only replace `/Users/serhiip/projects/lookout` when it is followed by `/`, `"`, `\`, whitespace or end of string, so `lookout-old` or `lookoutX` paths are left alone. There are 2,582 occurrences across 35 files under `~/.lookout` (counted 2026-10-30); a blind `sed` over them is the main data-corruption risk.
- **MUST** also consider the other spellings in logs and decide explicitly for each:
  - the tilde form `~/projects/lookout` (the server writes `~`-relative paths, as in `a.log` at `server.js` line 221)
  - the slug form `-Users-serhiip-projects-lookout`, inside tool output that references `~/.lookout/...` or `~/.claude/projects/...`
  - JSON-escaped forms
- **MUST** include the agent `cwd` field and `system/init` events' `cwd` in the rewrite, not only `dirs`. `FIELDS` includes `cwd` (`server.js` line 135). Replay calls `place(a, ev.cwd)` (line 403), and a fork's cwd must match the parent's session dir (comment at lines 203-204: "Claude Code finds a session by its cwd").
- **MUST** include `trash/wf-*/` (workflow JSON plus logs) in the rewrite. Restore-from-trash otherwise brings back old paths.
- **MUST** make idempotence real. A second run must neither re-rewrite already rewritten files nor fail half-way. Write per file to temp then `rename`, and make the whole run restartable from any point. The backup tarball must be taken once and never overwritten by a re-run.

**Repo folder rename (migration step 4)**

- **MUST** remove or `git worktree repair` the refactor's linked worktree before or after renaming the folder. Linked worktrees store absolute back-links, and "if the main worktree … is moved, linked worktrees will be unable to locate it" ([git-worktree](https://man.archlinux.org/man/git-worktree.1.en)). Simplest: the plan's last batch removes the worktree before cutover.
- **SHOULD** grep the repo for hard-coded `/Users/serhiip/projects/lookout` after the rename: docs, `.vscode`, `.claude/agent-memory`, and `docs/superpowers/memory/*.jsonl` records.

**GitHub rename (step 6)**

- **MUST NOT** create any new repo named `lookout` under the account afterwards. That breaks GitHub's redirects ([GitHub docs](https://docs.github.com/en/enterprise-cloud@latest/repositories/creating-and-managing-repositories/renaming-a-repository)).
- **SHOULD** still run `git remote set-url origin`, which GitHub recommends even though redirects work.

**Browser native ES modules**

- **MUST NOT** rely on jsdom to execute `web/` JS. jsdom does not implement `<script type="module">`: [jsdom#2475](https://github.com/jsdom/jsdom/issues/2475) is still open in 2026, and the maintainer position is to wait for a stable Node `vm` module API. Today's `tools/check.js` pattern pointed at `web/index.html` passes with zero code executed: a false green.
  - The UI smoke check must either load modules another way, for example a headless real browser, which the repo already uses from the npx cache for `pageerror` probes, or
  - prove execution with a sentinel the app sets after boot. The check must fail when the sentinel is missing.
- **MUST** add a static route for `web/css/*` and `web/js/*`. Today only `GET /` serves `index.html` (`server.js` line 1418-1420). The route must:
  - send `content-type: text/javascript` for `.js`/`.mjs`. MDN: modules need "a JavaScript MIME type such as `text/javascript`", otherwise strict MIME checking fails ([MDN Modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules)).
  - send `text/css` for CSS
  - reject `..` and paths that resolve outside `web/` after `path.resolve`. The server is unauthenticated and binds `127.0.0.1` (line 1602), but agents and other local processes can still request any path.
  - send `cache-control: no-cache`. Without it, a browser can keep stale module files across the owner's restart and run a mixed old and new module graph.
- **MUST** keep the whole UI served over `http://` from the server. Module scripts fail under `file://` with CORS errors (MDN Modules). This matters for the PWA goal and for any check that opens the file directly.
- **MUST** account for module semantics beyond `live`:
  - strict mode applies to all module code: any implicit global assignment throws
  - top-level declarations are no longer reachable as `window.x` or by name from other scripts: "module-defined variables are scoped to the module unless explicitly attached to the global object" (MDN Modules)
  - modules are deferred, which changes the timing of any code that today runs inline before `DOMContentLoaded`
  - no inline `on*=` handlers exist in `poc/index.html` today (0 matches), good, but no new ones can be added
- **MUST** keep the page's origin identical across cutover: `http://localhost:3100`, same scheme, host and port. localStorage is per origin ([MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)). The in-page key migration only sees keys of the origin it runs on. Changing the default port, or the owner switching to `127.0.0.1`, strands every `lookout.*` key.
- **MUST** recognise that the 3199 verification instance has its own, empty localStorage. The localStorage migration cannot be tested there against the owner's real keys unless those keys are seeded into that origin first (for example by exporting them from the 3100 origin in the devtools console).
- **MUST** make the localStorage migration safe against a stale tab. If a pre-cutover tab stays open, it keeps writing `lookout.*` keys after a fresh tab has migrated them. The migration must:
  - not overwrite an existing `floss.*` key with an old one
  - run only once, guarded by a flag
  - delete the old keys it migrated

  The cutover instructions must also tell the owner to close or reload every old tab.

**Node ESM on the server**

- **MUST** replace `__dirname` (used at `server.js` line 1420 and for `RELAY`) with `import.meta.dirname`, which exists from Node v20.11.0 / v21.2.0 ([Node ESM docs](https://r2.nodejs.org/docs/v21.7.0/api/esm.json)). Otherwise use `fileURLToPath(new URL('.', import.meta.url))`. Phase 1C owns confirming the installed Node version.
- **MUST** keep the relay path the 3100 server hands to `--mcp-config` valid until that server is restarted. It is an absolute path to `poc/mcp-relay.js` in the main checkout, computed at startup (line 168), and the server re-reads `poc/index.html` per request (line 1420). Moving `poc/mcp-relay.js` to `mcp/relay.js` on `main` breaks `send_to` for every agent that 3100 spawns or resumes afterwards, and moving `poc/index.html` breaks page loads. This is the domain reason behind the spec's batch rule: a batch that moves these files must be followed by the restart before any agent is started.

## 4. Common Traps in This Domain

1. **Moving `~/.claude/projects/<slug>` while a session in that cwd is live.** The dir comes back, and new transcripts land in the old slug ([#33634](https://github.com/anthropics/claude-code/issues/33634) explains the keying).
2. **Editing `~/.claude.json` while any `claude` is running.** Last writer wins; many reports, 2026-02 to 2026-07 (search summary).
3. **Blind `sed` over JSONL.** Prefix collisions and escaped strings. Also note that a `sed -i` that is not atomic and is interrupted leaves a truncated log, and restore then drops events after the bad line.
4. **A jsdom check that is green because nothing ran** ([jsdom#2475](https://github.com/jsdom/jsdom/issues/2475)).
5. **Wrong MIME type** (`application/octet-stream`) for `.js`, which fails module load with a strict MIME error in all browsers (MDN Modules).
6. **localStorage stranded by an origin change** (port or host) during a rename.
7. **Length-based prefix slicing of tool names** (`slice(14)`) surviving a rename.
8. **Linked worktrees orphaned by moving the main checkout** (git-worktree man page).

## 5. Regulatory / Compliance Notes

None apply: single-user, local-only tool. One hygiene rule from the spec is binding: committed test fixtures derived from real logs must contain no secrets or private chat. Real logs contain absolute paths, the owner's username and `apiKeySource` (`server.js` line 404). Scrub those, or synthesize them.

## 6. Recent Breaking Changes (last 12 months)

- No official Claude Code session-migration command exists as of 2026-10-30. [#33634](https://github.com/anthropics/claude-code/issues/33634) asked for `/migrate-sessions` (2026-03-12) and was closed by its author for resubmission, not fixed. The manual move remains the way.
- The `~/.claude.json` write race is still reported open against v2.1.198 (2026-07, per search summary). The owner's file shows `lastVersionBase: 2.1.314`; no fix is confirmed.
- Claude Code permissions: per the current docs, allow-rule globs are accepted only after a literal `mcp__<server>__` prefix. An unanchored `mcp__*` "is skipped and doesn't auto-approve anything" ([permissions](https://code.claude.com/docs/en/permissions)). This is relevant if anyone tries a rename-proof wildcard; it will not work.
- jsdom: no module-script support landed (issue open, 2026).

## 7. Design Constraints for the Plan (non-negotiable)

1. The migration refuses to run while any `claude` process has cwd or `--add-dir` under the old repo path. Checking port 3100 alone is not enough.
2. Every `~/.claude/projects/-Users-serhiip-projects-lookout*` dir moves to its `floss` counterpart.
3. `~/.claude.json` is backed up, then edited atomically (temp plus rename) and re-verified.
4. Path rewrite in `~/.lookout` (workflows, `trash/`, logs, `cwd` and `dirs` fields, `system/init` `cwd`) is boundary-aware and atomic per file. The backup tarball is taken once and never overwritten. The dry run prints per-file counts.
5. MCP rename is atomic across `mcpConfig`, `ALLOWED`, `toolLabel` (no fixed `slice(14)`), relay env vars and log rewrite. The script greps all Claude Code settings files for `mcp__lookout` and `//Users/serhiip/projects/lookout` rules and rewrites or reports them.
6. The UI smoke check must prove module code executed: a real-browser load, or a boot sentinel asserted by the check. A jsdom load of `web/index.html` alone does not count.
7. The server serves `web/**` with correct MIME types (`text/javascript`, `text/css`), `cache-control: no-cache`, and a traversal guard confined to `web/`.
8. The page origin stays `http://localhost:3100` across cutover.
9. The localStorage migration is run-once, never overwrites existing `floss.*` keys, and deletes the migrated `lookout.*` keys. Cutover steps tell the owner to reload every open tab.
10. Any batch that moves `poc/index.html` or `poc/mcp-relay.js` on `main` is immediately followed by the 3100 restart, before any agent is started or resumed.
11. The refactor's worktree is removed (or `git worktree repair` is run) before the folder rename.
12. Server ESM uses `import.meta.dirname` or `fileURLToPath`, not `__dirname`.

## 8. Open Questions for the Human

1. Should `~/.claude/history.jsonl` (95 prompt-history entries for this repo) and `githubRepoPaths` in `~/.claude.json` be migrated too? Recommended: yes, cheap.
2. Should the migration rewrite `mcp__lookout__` inside Claude Code's own session transcripts if a pre-cutover test shows that resuming a session with old tool names misbehaves? The spec currently leaves Claude transcripts untouched.
3. Should the slug form (`-Users-serhiip-projects-lookout`) and the tilde form (`~/projects/lookout`) inside chat log text be rewritten, or left as history? Restore only needs absolute paths in structured fields.
4. Is a headless real browser from the npx cache acceptable for the UI smoke check? It is not a package dependency, but it is not jsdom either. The alternative is a sentinel-based check plus a manual load.

## 9. Knowledge Base Updates

- Created `docs/superpowers/expert/_knowledge-base/claude-code-local-state.md`
- Created `docs/superpowers/expert/_knowledge-base/browser-native-esm.md`
