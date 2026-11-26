# Library audit: archived workflow descriptions (2026-11-26)

Spec: `docs/superpowers/specs/2026-11-26-archived-workflow-descriptions-design.md`

## 1. Tools Available

- Context7: ❌ (`ToolSearch "context7"` returned no tool). DEGRADED: WebFetch against the official Claude Code docs only (https://code.claude.com/docs/en/cli-reference and /headless, fetched 2026-11-26).
- Bash is clamped to memory/git scripts, so the local `claude --version` / `claude --help` could not be run. The installed CLI version is unknown. Flag availability below is from the live docs, not the installed binary.
- Manifests: none. The repo has no dependencies (vanilla, Node built-ins). The only "library" this spec adds is the `claude` CLI, already spawned by `server/agents/process.js`.
- V-memory recall: only the 2026-11-11 archive spec/plan/archaeology; nothing about CLI flags. Project memory `lookout-library-pins.md` covers marked/DOMPurify/jsdom, not relevant here.

## 2. Libraries Mentioned

| Name | Spec context | Current | Repo pinned | Maintenance | Status |
|---|---|---|---|---|---|
| `claude` CLI (Claude Code), `-p` print mode | summarizer spawn | docs mention features up to v2.1.328 (2026-11) | none (unpinned binary, `CLAUDE_BIN`) | actively released | 🟢 OK |
| `DEFAULT_MODEL` = `haiku` alias | summary model | alias resolves to current Haiku (docs: `--model` takes aliases) | `server/config.js:25` (`FLOSS_MODEL`) | n/a | 🟢 OK |
| Node `child_process`, built-ins | spawn, temp cwd | n/a | n/a | n/a | 🟢 OK |

No npm/pip dependency is introduced.

## 3. API Signatures Verified

| Flag the spec relies on | Documented? | Notes |
|---|---|---|
| `-p` / `--print`, stdin piped | ✅ | stdin is capped at 10 MB ("exits with a clear error and non-zero status"). Prompt may be the positional arg with the transcript on stdin. |
| `--model <alias>` | ✅ | accepts `haiku`. |
| `--no-session-persistence` | ✅ | print mode only, which fits. |
| `--setting-sources ''` (empty value) | ⚠️ NOT documented | Docs: "Comma-separated list of setting sources to load (`user`, `project`, `local`)". An empty list is never described. It may mean "none", may be rejected, or may fall back to defaults. The spec's isolation (no hooks, no CLAUDE.md) rests on this. See finding H1. |
| "no tools" | ✅ via `--tools ""` | Docs: `Use "" to disable all`. Not named in the spec ("no tools"). |
| "no MCP" | ✅ via `--strict-mcp-config` with no `--mcp-config` | Skips `.mcp.json`, `~/.claude.json` and plugin servers. Note `--tools` does not affect MCP tools. |
| "no hooks / no CLAUDE.md" | ✅ via `--safe-mode` (alt) | Disables CLAUDE.md, skills, plugins, hooks, MCP, custom commands/agents, auto memory; auth, model and built-in tools work normally. Docs give no minimum version. Managed-settings hooks still apply. |
| `--bare` | ✅ exists, ❌ unusable here | "never reads OAuth credentials or the system keychain"; needs `ANTHROPIC_API_KEY`. Floss `childEnv()` deletes `ANTHROPIC_API_KEY`/`ANTHROPIC_AUTH_TOKEN` to force the subscription login (`server/agents/process.js:18-27`). `--bare` would fail to authenticate. |
| `--permission-prompts none` | ✅ (v2.1.259+) | Optional extra: denies instead of waiting on a prompt. |
| `--max-turns` | ✅ print mode only | Optional guard; with no tools, one turn expected. |
| `--output-format json` | ✅ | `.result` holds the text; also reports failures in `result` on stdout (missing auth prints failure on stdout, not stderr). |

## 4. Critical Findings 🔴

None.

## 5. High-Priority Findings 🟠

**H1. `--setting-sources ''` is undocumented, and the isolation requirement depends on it.**
Evidence: CLI reference (fetched 2026-11-26) lists only `user`, `project`, `local` as values. Existing code uses `'user,project,local'` (`server/config.js:49`). The spec marks isolation as "approved" and an Anti-goal ("must not break archiving", and implicitly must not run Serhii's user hooks, e.g. the Compound V hooks, from a headless side process). If `''` is parsed as "default", the summary run loads user settings, hooks and CLAUDE.md.
Alternative, documented: `--safe-mode` (disables hooks, CLAUDE.md, plugins, MCP, skills, auto memory; keeps subscription auth and model selection). Combine with `--tools ""`, `--strict-mcp-config`, `--no-session-persistence`, cwd = temp dir. Version floor for `--safe-mode` is not stated in the docs; the builder must test it on the installed binary. Whatever flag set is chosen must be verified once against the real binary (a hook that writes a marker file must not fire).
Note the isolation flags protect only if the temp cwd holds no `.claude/` and user-level settings truly do not load; with `--setting-sources` omitted, `user` settings (hooks) load by default.

**H2. Auth path.** Do not use `--bare` (the documented "recommended for scripted calls"): it ignores OAuth/keychain and Floss strips API keys, so the call would fail and every backfill would silently retry on every start. Reuse `childEnv()` as the spec says.

## 6. Medium Findings 🟡

**M1. Failures are reported on stdout, exit code is not the only signal.** Docs: "When a failure happens inside the run, such as missing authentication, Claude Code prints the failure as the result on stdout." With plain text output a failed run could print an error message that the spec's "trims stdout; on success sets description" would save as the summary. Use `--output-format json` and check `is_error`/subtype and exit code, or at least require exit code 0 and reject empty output. Recommended: json, then read `.result`.

**M2. stdin cap of 10 MB.** The transcript budget (builder's call) must stay well under it; a clipped budget of tens of KB is fine.

**M3. The `haiku` alias floats.** It resolves to whatever Haiku the CLI version maps; behavior and cost can change with a CLI update. Acceptable for a 2-3 sentence summary; no pin recommended, but tests must not depend on it (they use `CLAUDE_BIN`, fine).

**M4. Persistence flag vs. fork.** `--no-session-persistence` is correct here (the main agents deliberately persist for forking; `server/config.js:52`). No conflict, but keep the comment so nobody copies `BASE_ARGS` into the summarizer: `BASE_ARGS` includes `--chrome`, `--allowedTools`, `--permission-prompt-tool stdio` and stream-json, all wrong for a one-shot summary.

## 7. Design Constraints for the Plan

MUST
- Spawn with `-p`, `--model DEFAULT_MODEL`, `--no-session-persistence`, `--tools ""`, `--strict-mcp-config` (no `--mcp-config`), cwd = a fresh temp dir, env from `childEnv()`.
- Choose the settings-isolation flag only after testing it on the installed binary: either prove `--setting-sources ''` loads nothing (a marker hook in a temp `~/.claude`-style settings must not fire), or use `--safe-mode`. Record which one and the CLI version in code comments or `docs/decisions.md`.
- Detect failure by exit code and, preferably, `--output-format json` (`is_error`), not by "stdout non-empty". Never save an error string as a description.
- Keep the transcript on stdin and well under 10 MB.
- Treat spawn `error` events (missing binary) as handled: log once, set nothing.
- Tests stub via `CLAUDE_BIN` and must also assert the argv passed (isolation flags present) since the stub cannot prove isolation.

MUST NOT
- Use `--bare` (breaks subscription login under `childEnv()`).
- Reuse `BASE_ARGS` for the summarizer.
- Rely on `--setting-sources ''` unverified.
- Pass `--allowedTools` or a permission prompt tool; there are no tools to approve.

## 8. Open Questions for the Human

1. Is the installed `claude` new enough for `--safe-mode`? (Unverifiable from this agent; `claude --help | grep safe-mode` answers it.) If not, which fallback: test `--setting-sources ''`, or point `--settings` at an empty file plus a cwd without `.claude/`?
2. Should the summary use `--output-format json` (robust failure detection, one extra parse) or plain text (spec as written)? Recommendation: json.

## 9. Knowledge Base Updates

- Created `docs/superpowers/library-audit/_knowledge-base/claude-cli.md` (print-mode isolation flags, dated 2026-11-26).
