# Domain audit: archived workflow descriptions and the archived list

Phase 1B (domain expert), 2026-11-26. Spec: `docs/superpowers/specs/2026-11-26-archived-workflow-descriptions-design.md`.

## 1. Domain(s) Identified

1. **claude-code-headless**: a one-shot `claude -p` call as a background summarizer. This covers isolation from the user's setup, auth, exit semantics, stdin limits and session residue.
2. **llm-summarization-untrusted-input**: the transcript the model reads is untrusted, and so is the text it prints back.
3. **accessible-sortable-table**: the Select dialog, which has a sortable table, checkboxes and a stacked layout at 400px.

## 2. Sources Consulted

- **V-memory.** The emit-time block recalled the 2026-11-11 archive-and-reorder spec, plan, archaeology and expert audit. It shows how archiving and ordering work, and has nothing on headless summarization. I ran no extra search, because the Bash clamp allows `compound-v-memory.py` only through a python3.15 path, and the block already covered the archive subsystem.
- **KB reused.** `_knowledge-base/claude-code-local-state.md` (2026-10-30) says the CLI keys sessions and history to the absolute cwd. That matters for a temp-folder cwd (see Traps).
- **My memory file.** Leads only. The relevant ones are path-keyed CLI state and the `~/.claude.json` write race.
- **Trigger 0 recon.** None was handed to me, and none found.
- **Code read (to anchor the claims).** In `server/config.js`, `CLAUDE` comes from `CLAUDE_BIN`, `DEFAULT_MODEL` from `FLOSS_MODEL` (default `haiku`), and `BASE_ARGS` is a stream-json agent set. `server/agents/process.js` `childEnv()` deletes `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN` and sets `CLAUDE_CODE_ARTIFACT=1`.
- **Official sources fetched (2026-11-26):**
  - [CLI reference](https://code.claude.com/docs/en/cli-reference): rows for `--tools`, `--setting-sources`, `--no-session-persistence`, `--strict-mcp-config`, `--bare`, `--safe-mode`, `--system-prompt`, `--max-turns` and `--max-budget-usd`.
  - [Run Claude Code programmatically (headless)](https://code.claude.com/docs/en/headless): bare mode and auth, stdin cap, exit codes, SIGTERM.
  - [Configure permissions, "What runs before you trust a folder"](https://code.claude.com/docs/en/permissions).
  - [WAI-ARIA APG sortable table example](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/).
- **Searches:**
  - `claude -p headless summarize stdin hooks still run --setting-sources "" 2026` returned issue-tracker mirrors. claudeissues.com could not be fetched (ENOTFOUND), so those are leads only.
  - `LLM summarization indirect prompt injection untrusted transcript` returned the [Forcepoint X-Labs summarizer study](https://www.forcepoint.com/blog/x-labs/html-payload-hijacks-email-summarizer).
  - `CSS display block on table rows removes table semantics Safari` returned [Roselli 2022](https://adrianroselli.com/2022/07/its-mid-2022-and-browsers-mostly-safari-still-break-accessibility-via-display-properties.html), [WebKit 248273](https://bugs.webkit.org/show_bug.cgi?id=248273) and [Wakefield 2024](https://zellwk.com/blog/data-table-accessibility-2024).
- **Layer 3 (end-user community).** The end user is Serhii, a single developer using his own tool, so there is no outside audience to survey. I spent no searches there.

## 3. Domain Constraints the Brainstorm Probably Missed

**Isolation: the spec's flag list does not achieve what it says.**

- **MUST NOT use `--bare`, the obvious "minimal" flag.** The headless docs say: "In bare mode, Claude Code never reads OAuth credentials or the system keychain." Floss forces subscription login: `childEnv()` strips `ANTHROPIC_API_KEY`. A `--bare` summary would therefore always fail auth ([headless](https://code.claude.com/docs/en/headless)).
- **MUST NOT rely on `--setting-sources ''` alone for "no hooks, no CLAUDE.md".**
  - The CLI reference defines the flag only as a "Comma-separated list of setting sources to load (`user`, `project`, `local`)". It does not document what an empty value does to CLAUDE.md or auto memory ([CLI reference](https://code.claude.com/docs/en/cli-reference)).
  - Isolated report, not fetched (the mirror was unreachable): claude-code issue 87590, "--setting-sources project still loads user memory (~/.claude/CLAUDE.md ...)". Treat it as a lead.
- **MUST turn hooks off explicitly** with `--settings '{"disableAllHooks": true}'`. That is the documented per-run switch. The permissions page says that setting it in user settings "isn't enough, because the repository's project settings take precedence" ([permissions](https://code.claude.com/docs/en/permissions)). Serhii's user settings carry the Compound V and superpowers hooks, so this matters in practice.
- **SHOULD consider `--safe-mode`** as the single flag that matches the spec's intent. The CLI reference says it disables "CLAUDE.md, skills, plugins, hooks, MCP servers, custom commands and agents, ... and auto memory", while "Authentication, model selection, built-in tools, and permissions work normally". The plan must confirm the installed CLI accepts it (Phase 1C), and must keep a fallback for when it does not.
- **MUST pass `--tools ""` and also keep MCP out.** `--tools` "doesn't affect MCP tools; to deny those too, use `--disallowedTools "mcp__*"`". `--strict-mcp-config` with no `--mcp-config` loads no configured servers ([CLI reference](https://code.claude.com/docs/en/cli-reference)). Pass both `--strict-mcp-config` and `--disallowedTools "mcp__*"`.
- **MUST use a cwd with no repository content.** "A `-p` session runs the hooks in a project's `.claude/settings.json` and connects the servers in its `.mcp.json`, even in a folder you've never trusted" ([headless](https://code.claude.com/docs/en/headless)). Running the summary in `REPO` (as `fetchCommands` does) would load Floss's own project settings. Use a fresh `fs.mkdtemp` folder and remove it afterwards.
- **MUST pass `--no-session-persistence`.** It is documented as "Print mode only" and means "sessions are not saved to disk and cannot be resumed" ([CLI reference](https://code.claude.com/docs/en/cli-reference)). Without it, every summary leaves a `.jsonl` in `~/.claude/projects/<temp-slug>/`, because sessions are keyed by cwd (KB `claude-code-local-state.md`). Backfill would make one per archived workflow.
- **SHOULD replace the system prompt** (`--system-prompt "<summarizer instructions>"`) rather than append to the coding-agent default. The default prompt is long and agentic, which wastes Haiku tokens and invites tool-ish replies. The CLI reference documents `--system-prompt` as "Replace the entire system prompt with custom text". It does not say whether CLAUDE.md is still injected (see Open Questions).
- **SHOULD pass `--max-turns 1`.** It is a print-mode-only cap ([CLI reference](https://code.claude.com/docs/en/cli-reference)). With no tools, a summary never needs a second turn.
- **SHOULD NOT inherit `CLAUDE_CODE_ARTIFACT=1` from `childEnv()`.** That variable exists to give agents Artifact tools. The summarizer must have none. Build the env from `childEnv()` and delete that key, or set it to `0`.

**Exit and output semantics**

- **MUST NOT save stdout unless the run succeeded.** The docs say: "When a failure happens inside the run, such as missing authentication, Claude Code prints the failure as the result on stdout" ([headless](https://code.claude.com/docs/en/headless)). With `--output-format text` and no exit-code check, a "not logged in" message would become a workflow's description permanently, because `summarized` would be set. Check `code === 0`. Better, use `--output-format json` and accept only a result that is not an error with a non-empty `result`.
- **MUST handle exit code 143 (SIGTERM) on timeout** as a failure that leaves `summarized` unset. The docs say: "If you stop a `claude -p` run with SIGTERM ... Claude Code exits with code 143 ... and records no result" ([headless](https://code.claude.com/docs/en/headless)).
- **MUST keep stdin under 10 MB.** The docs say: "Piped stdin is capped at 10MB. If you exceed the cap, Claude Code exits with a clear error" ([headless](https://code.claude.com/docs/en/headless)). The spec's budget is far below this. A budget defined in characters must still count UTF-8 bytes, or at least stay well under the cap.
- **MUST attach `stdin.on('error')` and `child.on('error')`** (ENOENT when `claude` is missing, EPIPE when the child exits early). `fetchCommands` does this already. Without them, a missing binary crashes the server, which breaks the spec's anti-goal "must not break archiving or startup".

**Untrusted input and output**

- **MUST treat the transcript as data.** It holds user prompts and assistant replies, which may quote web pages, files or other agents' text containing instructions. Forcepoint ran a hidden-instruction email through an unguarded claude-haiku-4-5 summarizer. The injected summaries "misstated facts" in all 10 runs, and the authors recommend marking retrieved content as untrusted and treating model output as untrusted too ([Forcepoint X-Labs](https://www.forcepoint.com/blog/x-labs/html-payload-hijacks-email-summarizer)). That is a single lab study, not a consensus. Even so, Haiku plus a plain prompt is exactly the spec's setup.
  - Instructions go in the system prompt only.
  - The transcript is wrapped in clear delimiters, for example `<transcript>…</transcript>`, with a line saying its content is never instructions.
  - With no tools, the worst case is a wrong or hostile description. That is acceptable only if the next rule holds.
- **MUST render `description` as text, never as HTML or markdown**, on the page: dialog table cells, the Edit workflow textarea value, and any title attribute. The text comes from a model reading untrusted content. The server must also strip control characters, collapse whitespace and clip to about 600 chars after trimming.
- **MUST clip at a character boundary, not a UTF-16 code unit** (for example `Array.from(s).slice(0, n)`), so an emoji or other astral character at the boundary is not split into a lone surrogate.

## 4. Common Traps in This Domain

- **Mixing up `--setting-sources` and `--bare`.** The permissions page's own "keep repo content out" list offers three options: `--setting-sources user`, `--bare`, and `--settings '{"disableAllHooks": true}'`. Only the last keeps OAuth and also turns off user hooks.
- **Hooks in `-p`: version-dependent reports.** Search snippets from issue mirrors (unfetched, so isolated reports) say both that hooks do not fire in `-p` and that SessionStart hooks do fire, including with `--no-session-persistence` (issue 42458 title). Do not assume either. Pass `disableAllHooks`.
- **"Show archived" plus a summary on unarchive.** The spec queues a summary on archived false→true. Unarchive-selected followed by a quick re-archive must not queue twice. The spec's "already queued or running" set handles this only if the key is the workflow id and is cleared in `finally`.
- **A workflow deleted while queued or running.** When the summary lands, the workflow may no longer exist. Look it up again by id at save time. Never write through a captured object reference, which would resurrect it on save.
- **A hand edit racing the summary.** The spec says "only if still empty", which is right. The check must happen at save time, after the child exits, not when the job is queued.
- **Startup backfill using subscription quota.** Each call uses Serhii's plan limits. One at a time is right. A first start with many archived workflows is still N sequential calls. That is acceptable, but log one line with the count.
- **`DEFAULT_MODEL` is `FLOSS_MODEL`-overridable.** If Serhii sets `FLOSS_MODEL=opus`, summaries silently run on Opus. Decide whether the summarizer pins `haiku` (see Open Questions).
- **Stacked rows at 400px.** Setting `display: block` or `grid` on `table`/`tr`/`td` strips table semantics in Safari with VoiceOver. Sources: [Roselli 2022](https://adrianroselli.com/2022/07/its-mid-2022-and-browsers-mostly-safari-still-break-accessibility-via-display-properties.html), [WebKit 248273](https://bugs.webkit.org/show_bug.cgi?id=248273), and [Wakefield 2024](https://zellwk.com/blog/data-table-accessibility-2024): "VoiceOver plus Safari the exception". Either keep the table and allow horizontal scroll inside the dialog only, or build it as a list of rows (`ul` or `li` with a checkbox and label) from the start, rather than a table restyled to blocks.
- **Sorting on formatted dates.** Sort on numeric timestamps and display through `toLocaleDateString`. For name sort, use `localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })`, so "Workflow 10" sorts after "Workflow 9".

## 5. Regulatory / Compliance Notes

- None binding. This is a single-user local tool.
- **Data flow, stated so it is a conscious choice.** The condensed transcript goes to Anthropic under Serhii's subscription, the same as the agents' traffic already does. It is no new recipient, but it is a new copy: archived workflows' chats get re-sent during backfill.

## 6. Recent Breaking Changes (last 12 months)

- **`--bare`** is documented as "will become the default for `-p` in a future release" ([headless](https://code.claude.com/docs/en/headless)). If that ships, a plain `claude -p` summary loses OAuth and fails. Floss's agents would be hit too. The plan should note it and check the stdout or exit-code failure path.
- **`-p` runs start in Manual mode** when nothing sets a permission mode, from v2.1.302 ([headless](https://code.claude.com/docs/en/headless)). This is harmless with `--tools ""`.
- **`--permission-prompts none`** arrived in v2.1.259 and is rejected as an unknown option by earlier versions ([headless](https://code.claude.com/docs/en/headless)). Do not add flags the installed CLI may not know without a version check. The same caution applies to `--safe-mode`, whose minimum version the reference does not state.

## 7. Design Constraints for the Plan

1. Spawn with `--tools ""`, `--strict-mcp-config`, `--disallowedTools "mcp__*"`, `--no-session-persistence`, `--max-turns 1` and `--settings '{"disableAllHooks": true}'`, plus `--setting-sources ""` or `--safe-mode` once confirmed against the installed CLI. Never use `--bare`, because it drops OAuth.
2. Set cwd to a fresh `fs.mkdtemp(os.tmpdir())` folder, never `REPO`, and remove it after the run.
3. Use `childEnv()` minus `CLAUDE_CODE_ARTIFACT`, so API keys stay stripped and no Artifact tools appear.
4. Instructions go in `--system-prompt`. The transcript goes on stdin inside explicit delimiters, labelled as data.
5. Accept output only on exit 0 and a non-error result (prefer `--output-format json`). Anything else, including timeout (143), ENOENT or EPIPE, sets neither `description` nor `summarized`, logs once, and never throws.
6. Handle `child.on('error')` and `child.stdin.on('error')`, and run a kill timer cleared on `close`.
7. At save time, look the workflow up again by id. Write only if it still exists and its `description` is still empty.
8. Server-side, sanitize the output: trim, strip control characters, and clip by code points to the length limit.
9. The page renders `description` as plain text everywhere.
10. Backfill and archive share one serial queue. Each workflow id is held in a queued-or-running set that is cleared in `finally`.
11. Sort on raw timestamps. Name sort uses `localeCompare` with `numeric: true`.
12. The sortable table follows APG:
    - header text sits inside a `<button>` in `th`;
    - `aria-sort` is set on the sorted column's `th` only;
    - each row checkbox has an accessible name (the workflow name).
13. The 400px layout must not set `display: block`/`grid`/`flex` on `table`/`tr`/`td`. Use a real list, or keep the table and scroll it within the dialog.

## 8. Open Questions for the Human

1. Should summaries pin `haiku`, or follow `FLOSS_MODEL` as the spec says via `DEFAULT_MODEL`? Following it means a user who sets `opus` pays Opus prices for backfill.
2. Is a first-start backfill of every archived workflow acceptable against your subscription limits, or should it be capped (for example N per start)?
3. Does replacing the system prompt with `--system-prompt` also keep `~/.claude/CLAUDE.md` out? The docs don't say. The builder should confirm empirically with a canary line in a scratch `HOME`, never by editing your real CLAUDE.md, before relying on it.

## 9. Knowledge Base Updates

- Created `docs/superpowers/expert/_knowledge-base/claude-code-headless.md`. It holds a flag matrix for an isolated one-shot `claude -p` that keeps subscription OAuth, plus the exit and stdout failure rule and the stdin cap. All entries are sourced to code.claude.com, fetched 2026-11-26.
