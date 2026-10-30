# Claude Code Local State Knowledge Base

Maintained by Compound V Phase 1B advisor. Append at the bottom on each pass.

---

## Updated 2026-10-30 — floss refactor (repo rename / data migration)

Where the `claude` CLI keys state to absolute paths. If you rename or move a folder, each of these needs handling:

| State | Location | Keyed by | Source |
|---|---|---|---|
| Session transcripts (`--resume`) | `~/.claude/projects/<slug>/<session-id>.jsonl` | slug = absolute cwd with non-alphanumerics → `-` | [anthropics/claude-code#33634](https://github.com/anthropics/claude-code/issues/33634) (2026-03-12); observed on disk 2026-10-30 |
| Per-project auto memory | `~/.claude/projects/<slug>/memory/` | same slug | observed on disk 2026-10-30 |
| Trust, per-project settings, `allowedTools` | `~/.claude.json` → `projects["<abs path>"]` | absolute path | observed 2026-10-30 |
| GitHub repo → local path | `~/.claude.json` → `githubRepoPaths["owner/repo"]` | repo slug | observed 2026-10-30 |
| Prompt up-arrow history | `~/.claude/history.jsonl` (`"project"` field) | absolute path | observed 2026-10-30 |
| Live session records | `~/.claude/sessions/<pid>.json` | pid | observed 2026-10-30 |
| Transcript lines | each line carries `"cwd"` | absolute path | observed 2026-10-30 |

Rules:
- `~/.claude.json` is rewritten whole by every running `claude`, with no locking. Several issue reports (2026-02 to 2026-07) describe clobbering and "corruption", for example [#29395](https://claudeissues.com/issue/29395-concurrent-processes-corrupt-claude-json-via-unsynchronized-read-modify-write) and [#73364](https://claudeissues.com/issue/73364-concurrent-sessions-clobber-claude-json-reverting-hastrustdialogaccepted-and-oth). Edit it only when no `claude` process runs, and do it atomically.
- No official session-migration command exists as of 2026-10-30 (#33634 requested one).
- MCP tool names are `mcp__<server>__<tool>`. Allow-rule globs work only after a literal `mcp__<server>__` prefix; unanchored `mcp__*` is skipped ([permissions docs](https://code.claude.com/docs/en/permissions), fetched 2026-10-30). Renaming an MCP server changes every tool name and every permission rule that names it.
- `//path` in permission rules means an absolute filesystem path. Such rules break on a folder rename (same docs).
- Linked git worktrees break when the main checkout moves. Use `git worktree repair` ([git-worktree](https://man.archlinux.org/man/git-worktree.1.en)).
- Unverified lead: a resumed session whose transcript contains `tool_use` names of a since-renamed MCP server. Behaviour not documented; test on a copy.
