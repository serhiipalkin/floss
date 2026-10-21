# Live Claude Code POC

Throwaway. Drives the real `claude` CLI from a local page and shows the main agent and its sub-agents as boxes with live activity.

## Run

```
node poc/server.js
```

Open http://localhost:3100, type a prompt, press Send. Send again to ask a follow-up in the same session. "Stop session" kills the CLI process; the next Send starts a new one.

The server spawns (cwd = the lookout repo):

```
claude -p --input-format stream-json --output-format stream-json --verbose \
  --model haiku --tools Read,Grep,Glob,Agent --allowedTools Read,Grep,Glob,Agent \
  --disallowedTools Bash,Edit,Write,NotebookEdit,WebFetch,WebSearch \
  --permission-mode dontAsk --setting-sources project --no-session-persistence
```

User messages go to stdin as JSON lines (`{"type":"user","message":{"role":"user","content":"..."}}`); stdin stays open, so the session stays alive between turns. Every stdout line is written to `poc/last-run.jsonl` (gitignored, truncated per session) and pushed to the page over SSE (`GET /events`, `POST /send`, `POST /stop`). Set `POC_MODEL` to use another model.

## Billing

The child env has `ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN` deleted, so the CLI uses the Claude Code subscription login. The `init` event confirms it with `apiKeySource: "none"`, and a `rate_limit_event` reports the five-hour and seven-day subscription windows. `total_cost_usd` in the result is list price for reference, not a charge.

## Safety

`--tools` limits the session to Read, Grep, Glob and the sub-agent tool; `dontAsk` denies anything else instead of prompting. Asked to write a file, the agent replies that Write is unavailable. User CLAUDE.md is still loaded (it is memory, not a settings source).

## What the stream looks like (v2.1.305)

- The sub-agent tool is `Agent` in `tool_use` blocks and in `--tools`, but the `init` event lists it as `Task`.
- Sub-agent tree: the main stream's `Agent` tool_use (`input.description`, `subagent_type`, `prompt`) opens a box. Every message inside the sub-agent carries `parent_tool_use_id` = that tool_use id (plus `agent_id`, `subagent_type`, `task_description`). The matching `tool_result` in the main stream closes it and carries the sub-agent's final answer; the sub-agent's own final text is not streamed as an assistant message.
- Extra `system` events give a parallel task lifecycle keyed by `tool_use_id`: `task_started`, `task_progress` (human-readable `description` like "Reading prototype/index.html", `last_tool_name`, token usage), `task_updated`, `task_notification` (status, summary, output file).
- The first message inside a sub-agent is a `user` message echoing its prompt.
- `init` is emitted again on every turn. `thinking_tokens` system events and `thinking` blocks appear too.
- `result` has `total_cost_usd`, `usage`, `modelUsage` per model, `num_turns`, `duration_ms`, `permission_denials` and `subagent_stats` (spawned/completed/by type). Cost appears to accumulate across turns of the session.

## Limits

- One session at a time, held in server memory; no resume. Late page loads replay the session's events.
- No permission prompts are surfaced; denied tools just fail.
- No `--include-partial-messages`, so text arrives per message, not per token.
