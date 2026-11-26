# Claude Code Headless Knowledge Base

Maintained by Compound V Phase 1B advisor. Append at the bottom on each pass.

---

## Updated 2026-11-26 — archived workflow descriptions (one-shot `claude -p` summarizer)

### Isolated one-shot `claude -p` that keeps the subscription login

| Goal | Flag | Note | Source |
|---|---|---|---|
| No built-in tools | `--tools ""` | Does not affect MCP tools | [CLI reference](https://code.claude.com/docs/en/cli-reference) |
| No MCP | `--strict-mcp-config` with no `--mcp-config`, plus `--disallowedTools "mcp__*"` | | CLI reference |
| No hooks | `--settings '{"disableAllHooks": true}'` | The user-settings value can be overridden by project settings | [permissions, "What runs before you trust a folder"](https://code.claude.com/docs/en/permissions) |
| No user/project settings | `--setting-sources` with a list | An empty value is undocumented. CLAUDE.md coverage is unclear (issue 87590, lead only) | CLI reference |
| Everything off, auth kept | `--safe-mode` | Disables CLAUDE.md, skills, plugins, hooks, MCP and auto memory; "Authentication ... work normally". Minimum version not stated | CLI reference |
| No session file | `--no-session-persistence` | Print mode only | CLI reference |
| One turn | `--max-turns 1` | Print mode only | CLI reference |
| Own prompt | `--system-prompt` | Replaces the default prompt | CLI reference |
| No repo content | cwd = empty temp dir | `-p` runs project hooks and `.mcp.json` "even in a folder you've never trusted" | [headless](https://code.claude.com/docs/en/headless) |

Rules:
- **NEVER use `--bare` with subscription auth.** "In bare mode, Claude Code never reads OAuth credentials or the system keychain" ([headless](https://code.claude.com/docs/en/headless)). The docs also say `--bare` "will become the default for `-p` in a future release", so watch for it.
- **Failure text lands on stdout.** "When a failure happens inside the run, such as missing authentication, Claude Code prints the failure as the result on stdout" ([headless](https://code.claude.com/docs/en/headless)). Check the exit code, or use `--output-format json` and check that the result is not an error.
- **SIGTERM exits 143**, and no result is recorded (headless).
- **Piped stdin is capped at 10MB.** Over the cap, the CLI exits non-zero (headless).
- **Permission mode.** From v2.1.302, `-p` starts in Manual mode when no permission mode is set. `--permission-prompts none` needs v2.1.259 or later; older CLIs reject it as an unknown option (headless).
- **Lead, not verified (mirror unreachable 2026-11-26):** claude-code issue 42458 says `--no-session-persistence` still runs SessionStart hooks from the cwd project. Reports on whether hooks fire in `-p` conflict across versions. Pass `disableAllHooks` rather than relying on either.

### Summarizing untrusted transcripts with a small model

- **Injection is demonstrated, not just theoretical.** In a lab study, an unguarded claude-haiku-4-5 email summarizer misstated facts in 10 of 10 injected runs ([Forcepoint X-Labs](https://www.forcepoint.com/blog/x-labs/html-payload-hijacks-email-summarizer)). That is a single study.
- **Mitigation.** Put instructions in the system prompt only, and the input in delimiters marked as data. Give the model no tools, and treat its output as untrusted: render it as text and sanitize it on the server.
