# Live Claude Code POC

Throwaway. A small multi-agent orchestrator on top of the real `claude` CLI: start several agents, fork sub-agents off them, watch the sub-agents Claude Code starts itself, chat with any of them, and let agents message each other.

## Run

```
node poc/server.js
```

Open http://localhost:3100. "New agent" starts one. Click any box in Discussion flow to open its chat (up to 3 columns). "Search chats" in its header filters the current workflow's boxes by title, task or any message (tool calls excluded); parents of a match stay visible, and each match shows the matching line. Esc clears it. Ctrl/Cmd+Enter sends. The server owns all state; the page gets a snapshot on connect plus patches over SSE (`GET /events`), so a reload loses nothing. Stopping the server (Ctrl+C / SIGTERM) saves, then stops every `claude` process it started; the next start brings everything back (see Persistence). **Restart the server to test it**: there is no UI for that.

Env: `POC_PORT` (3100), `POC_MODEL` (default `haiku`), `CLAUDE_BIN` (`claude`), `POC_HOME` (`~/.lookout`; point it at a scratch folder to test without touching your real store).

## Persistence

Everything lives in `~/.lookout/<repo-slug>/` (the repo path with every non-alphanumeric character turned into `-`):

```
index.json               { wfSeq, agentSeq }: id counters, so ids never repeat after a restart
workflows/<wf-id>.json   { id, name, dirs, created, phase, openChats, agents: [...], links: [...], pending: [...] }
logs/<agent>.jsonl       raw stream-json stdout of every process that agent ever ran, appended, never truncated
images/<hash>.<ext>      images you attached, named by content hash; kept when a workflow is deleted
trash/<wf-id>-<time>/    deleted workflows: their JSON and their agents' logs
```

- **Workflow file**: metadata only. Each agent record has `id, kind, wf, parent, owner, toolUseId, subtype, prompt, sessionId, forkedFrom, model, dirs, title, task, created, usage`; built-in sub-agents are included. `links` are the `send_to` counts touching the workflow; `pending` are messages accepted but not yet written to a process (queued behind a busy turn, or waiting for a stopped agent). No chat text. Written atomically (tmp file + rename), debounced 200 ms, on every metadata change: workflow created or edited, agent / fork / built-in sub-agent created, session id learned, usage updated, link, message queued or delivered, open chats or phase changed.
- **Log lines Lookout adds** next to the CLI's own: `{type:'poc', subtype:'spawn', resume, fork, at}`, `{subtype:'stdin', text, item, at}` for every message written to stdin (`item` holds `k`, `from`, `via`, `shown`, `connect`, so "Message from…" and "Result from sub-agent…" come back with their sender), `{subtype:'stderr', line, at}`, `{subtype:'exit', code, signal, by, at}` (`by`: `user`, `server`, or null when it ended by itself).
- **Restore on start**: workflows and agent records are loaded, every agent we own comes back `stopped` with no process, and its chat is rebuilt by running its log through the same handlers as live (`onLine` → `onEvent` / `onPoc`) with patches, saves and side effects off: no stdin writes, no fork-result delivery, no queue handling (those already appear as `stdin` lines in the target's own log). Item times come from the events' `timestamp` or the poc lines' `at`. Built-in sub-agents are rebuilt from their parent's log. A missing log shows "History not found". With no workflow files, "First workflow" is created.
- **Resume on demand**: sending a stopped agent anything (composer, Connect, `send_to`, a fork's result) respawns it with `claude --resume <its session id>` (no `--fork-session`), the same model and tools, and the `--add-dir` folders it was first started with, then delivers the message; messages that were pending go first. Verified: after a restart the agent recounted what it had done before and kept its session id. Forking a stopped agent works from its session id without starting it. `list_agents` lists stopped agents as `[stopped]`. The page shows a hollow dot and "Stopped".
- **Page state**: open chats and the viewed phase are in the workflow file (`POST /api/workflows/:id {openChats}` / `{phase}`); only the selected workflow id stays in localStorage.
- **Delete workflow** (Edit workflow → Delete workflow → confirm in the dialog): stops its processes and moves its JSON and its agents' logs to `trash/`. Claude Code's session files in `~/.claude/projects/…` are left alone.

## What runs

Each agent you start is one process (cwd = the lookout repo):

```
claude -p --input-format stream-json --output-format stream-json --verbose --forward-subagent-text \
  --allowedTools Agent,mcp__lookout__list_agents,mcp__lookout__send_to \
  --setting-sources user,project,local --strict-mcp-config \
  --model haiku --mcp-config '{"mcpServers":{"lookout":{"type":"stdio","command":"<node>","args":["poc/mcp-relay.js"],"env":{"LOOKOUT_AGENT":"agent-1","LOOKOUT_PORT":"3100"}}}}' \
  --session-id <uuid>                     # top-level agent
  --resume <parent session> --fork-session # forked sub-agent instead
```

Permissions are your own Claude Code settings: `~/.claude/settings.json` plus the repo's, with their `defaultMode`, allow/deny rules, hooks, plugins and global CLAUDE.md. Verified headless with `defaultMode: "auto"`: Write and Bash ran with no denials. An "ask" rule can't prompt in `-p`, so it ends as a denial. `--strict-mcp-config` still keeps your own MCP servers out.

`ANTHROPIC_API_KEY` and `ANTHROPIC_AUTH_TOKEN` are deleted from the child env, so it uses the subscription login (`init` reports `apiKeySource: "none"`). `total_cost_usd` is list price, not a charge. Each process's raw stdout is appended to `~/.lookout/<repo-slug>/logs/<agent>.jsonl`. Flags checked against `claude --help` on 2.1.306.

## Features and how they map to the CLI

| Feature | CLI mechanism |
|---|---|
| New agent | New process with `--session-id`. First message is the task plus one line telling it its name and the lookout tools. Gets its own lane. |
| New sub-agent (fork) | New process with `--resume <parent session id> --fork-session`. It starts with the parent's full history (verified: the fork named the file the parent had read). First message: "You are agent-N, a sub-agent of agent-M… Task: …". When the fork goes idle, the server writes "Result from sub-agent agent-N: <result>" to the parent's stdin, queued if the parent is busy. Forks of forks take the same path (not tested). |
| Built-in sub-agents | `Agent` tool_use in a stream opens a nested box. Events with `parent_tool_use_id` belong to it (`--forward-subagent-text` adds its text). `task_started` / `task_progress` / `task_notification` give its description, live activity, final status and summary. Read-only chat: "Started by X; message it through its parent". |
| Chat | Composer writes `{"type":"user",...}` to that process's stdin. Busy agents queue the message until their turn ends; it shows "Queued", then moves to where it was actually read. Images (paste, drop on the composer, or "Attach image"; PNG, JPEG, GIF, WebP, 5 MB each) show as removable thumbnails, are saved under `images/`, and are sent as base64 `image` blocks before the text. The `stdin` log line keeps only their file names (`item.imgs`), so a restart shows the thumbnails again. Verified: haiku named the colour of an attached PNG. |
| Slash commands | Typing `/` in an agent's message box opens the command list, as in Claude Code: ↑/↓ pick, Tab fills it in, Enter fills it in and sends it when it takes no arguments, Esc closes. The list comes from an `initialize` control request: once when the server starts (a short-lived `claude -p` that gets no message, so no model call) and from each agent process at start (`init` only gives names; this answer has `name`, `description`, `argumentHint`), kept in `~/.lookout/<repo-slug>/commands.json` and sent as `{t:'commands'}`. The command itself is just the message text: `-p` runs a message that starts with `/` as a command (verified: `/context` returned the context table, also after a resume). Not checked: whether it still runs as a command when images are attached (the message is then a list of blocks). |
| Agent-to-agent (`send_to`) | `poc/mcp-relay.js`: a zero-dependency MCP server over stdio (newline-delimited JSON-RPC: `initialize`, `tools/list`, `tools/call`, `ping`). Tools `list_agents()` and `send_to(agent, text)` call `GET /api/agents` and `POST /api/relay` on the server, which writes "Message from agent-N: …" to the target's stdin (queued if busy) and records a link `{from, to, n}`. Boxes on both ends show ↔ chips; clicking one scrolls to and flashes the other box. |
| Workflows | Server-side only (not a CLI concept). A workflow holds its agents; forks and built-in sub-agents inherit their parent's. `list_agents` only lists agents in the caller's workflow and `send_to`/Connect refuse other workflows. Each workflow keeps its open chats and viewed phase. Brainstorm is live; Plan to Ship are static mocks. Saved to disk, see Persistence. |
| Workflow folders | Set when creating or editing a workflow: "Choose folders…" opens the native macOS folder dialog through the server (`osascript` `choose folder … with multiple selections allowed`, because browsers never reveal real paths), or type a path (`~` expands, each must exist). Any number of folders; remove with ×. Every agent the workflow starts gets them as `--add-dir`; running agents keep the folders they started with. Folders limit access only as far as your permission mode does: under `auto` an agent may read outside them. |
| Stop (chat) | Shown next to Send while the agent works. Writes `{"type":"control_request","request_id":…,"request":{"subtype":"interrupt"}}` to stdin, like Esc in Claude Code: the CLI answers with a `control_response`, ends the turn with a `result` of subtype `error_during_execution`, and keeps the process and session. The chat shows "Turn stopped by you". Messages queued behind the turn are still sent. "Stop the process" below kills the process instead. |
| Docs, Visual, Decisions, Outcomes | Four layout blocks; like Chats and Discussion flow they can be moved and collapsed (the chevron by the title; saved as `lookout.coll`). Docs and Visual are real. Visual lists pages this workflow's agents wrote with the brainstorming visual companion, `<root>/.superpowers/brainstorm/<session>/content/*.html` for the repo and the workflow's folders (the companion's `waiting` / `ready` screens skipped), newest first, titled by their first `h1`/`h2`, each with the agent that wrote it (the last Write or Edit of that path in an agent's chat; click it to open that chat). Pages with no known writer, written outside Lookout, are not listed. Docs lists the Markdown files (`.md`) this workflow's agents created or changed with Write or Edit, found from the same writer map rather than a folder scan; files since deleted drop out, and each is titled by its first `# ` heading (else its file name), shown relative to the repo or the workflow folder that holds it, newest first by mtime, with the same "by agent-N" line. A Newest / By agent switch in each block's header sorts its rows newest first by modified time, or grouped under the main agent of whoever wrote them (sub-agents' and forks' files go to their main agent), newest first within each group; groups are ordered by their latest activity: their files, or any message or tool call (notes excluded) by the main agent, its sub-agents or agents connected to them by `send_to`, so a new message anywhere in that family moves its whole group to the top (saved as `lookout.dSort` / `lookout.vSort`). Rows in both can be archived (page-only, `lookout.varch`) with a Show/Hide archived toggle per block. The server polls every 2 s and sends `{t:'visuals'}` / `{t:'docs'}` on change. "Open" shows it in a floating panel over the layout (one panel for both visuals and docs, one file at a time; drag by the title bar, resize from the corner, Esc or × closes; place and size saved as `lookout.vf`), and ↗ on the row or "Open in window" on the panel opens it in its own window. Visuals load `GET /visuals/:id`: fragments are wrapped in the companion's own `frame-template.html` (newest superpowers version in the plugin cache, minus its connection status), full documents are served as they are. Docs load `GET /docs/:id`: the Markdown rendered on the server by a small built-in renderer (headings, paragraphs, lists, tables, inline and fenced code, links, bold/italic, quotes; no dependency), with everything escaped (raw HTML in a doc shows as text, only http(s)/mailto/relative links) and a CSP that allows no script; light and dark follow `prefers-color-scheme`. Decisions and Outcomes are static mocks. |
| Connect | Writes "Please coordinate with agent-N (…). Message it with the lookout send_to tool, agent "agent-N". <your text>" to the agent's stdin, as a user message. |

HTTP API (the page uses the same): `POST /api/workflows {name, dirs}`, `POST /api/workflows/:id {name, dirs, openChats, phase}` (edit; any subset), `DELETE /api/workflows/:id`, `POST /api/agents {task, model, wf}`, `POST /api/agents/:id/send {text, images: [{type, data}]}`, `GET /images/<name>`, `GET /visuals/:id`, `GET /docs/:id`, `/sub {task, model}`, `/connect {to, text}`, `/interrupt`, `/stop`, `GET /api/state`, `GET /api/agents?self=<agent>`, `POST /api/relay {from, to, text}`.

## What the stream looks like (2.1.306)

- The sub-agent tool is `Agent` in `tool_use` and `--tools`, but `init` lists it as `Task`. `init` is emitted on every turn.
- **Built-in sub-agents can start their own sub-agents.** One run: the main agent started a general-purpose sub-agent, which started an Explore sub-agent (`spawn_depth: 2`, `parent_task_id` set; `subagent_stats.max_depth: 2`, `spawned_by_subagents: 1`). The grandchild's events carry `parent_tool_use_id` = the child's Agent tool_use id, so they nest the same way.
- **Sub-agents may run in the background.** Haiku sometimes starts one with `is_backgrounded: true`: the Agent `tool_result` comes back at once ("Async agent launched"), the turn emits a `result`, then the CLI starts a new turn by itself when the sub-agent finishes and emits a second `result`. So `result` alone does not mean idle. The server treats an agent as idle only on a `result` while `background_tasks_changed` reports no tasks, and takes a built-in sub-agent's final answer from `task_notification.summary`.
- **Bash commands emit task events too** (`task_started` / `task_notification` with `task_type: "local_bash"`). Only `task_type: "local_agent"` is a sub-agent; the server ignores the rest, and on start drops sub-agent records that an older server made from Bash commands.
- `result` has `total_cost_usd` (cumulative per process), `usage`, `num_turns`, `subagent_stats`.
- MCP tools appear in `init.tools` as `mcp__lookout__*` alongside `--tools`; `--tools` only limits built-ins. Inline JSON works for `--mcp-config`, so no config file is written.

## Limits found

- **A fork thinks it is its parent.** It inherits the parent's history, so despite the first message naming it, it sometimes signs messages "agent-1 here". Routing is still right, because the server, not the model, puts the sender's name on every message.
- **A fork's every turn goes back to its parent**, including turns caused by your chat or another agent's message, so the parent's chat gets one "Result from sub-agent" per fork turn.
- **A fork made while the parent is mid-turn** sees the parent's pending message but not its answer.
- **Agents are chatty over `send_to`.** Two Haiku agents traded hellos and acks for a round before stopping. Nothing stops a loop except the models.
- Sessions are now saved to `~/.claude/projects/…` (forking needs them), so they show up in `claude --resume`.
- Stopping an agent kills its process; a later message resumes its session. Built-in sub-agents can't be messaged or forked (not our processes), and one still running when its parent stops is shown stopped for good.
- No permission prompts are surfaced; an "ask" rule just denies. No `--include-partial-messages`, so text arrives per message.
- **Persistence limits.** A server killed with SIGKILL or a crash loses up to 200 ms of metadata and writes no exit lines; restore still marks everyone stopped, but a tool call that was running stays "running" in the chat. Output a process printed after the server's SIGTERM is lost. Logs grow without bound and the whole log is replayed on every start. A resumed agent gets the folders it started with, not the workflow's current ones. If Claude Code's session file is gone, resuming fails with the CLI's error in the chat. Trash is never emptied. The old `poc/logs/` folder is no longer used.
