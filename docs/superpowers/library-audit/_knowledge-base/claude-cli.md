# Claude Code CLI Library Knowledge Base

Maintained by Compound V Phase 1C validator. Append at the bottom.

---

## Updated 2026-11-26 — archived workflow descriptions (headless summarizer)

Source: https://code.claude.com/docs/en/cli-reference and https://code.claude.com/docs/en/headless (WebFetch 2026-11-26; Context7 unavailable, installed binary not runnable by the auditor).

- `--setting-sources` takes a comma list of `user`, `project`, `local`; an empty value is not documented. Floss uses `user,project,local` (`server/config.js:49`).
- `--safe-mode`: disables CLAUDE.md, skills, plugins, hooks, MCP, custom commands/agents, auto memory; auth, model selection, built-in tools work. No minimum version stated in docs.
- `--bare`: skips hooks/CLAUDE.md/MCP etc. but never reads OAuth or keychain; needs `ANTHROPIC_API_KEY`. Incompatible with Floss `childEnv()`, which deletes API keys to force subscription login. Docs say bare "will become the default for -p in a future release": watch for this.
- `--tools ""` disables all built-in tools; does not affect MCP tools (`--strict-mcp-config` without `--mcp-config` for that).
- `--no-session-persistence`: print mode only.
- `--permission-prompts none`: v2.1.259+.
- Failures inside a `-p` run (e.g. missing auth) are printed as the result on stdout; piped stdin capped at 10 MB.
- Docs reference versions up to v2.1.328 on this date.
