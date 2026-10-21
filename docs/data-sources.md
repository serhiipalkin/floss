# Data sources: from replay to real sessions

The prototype replays scripted events. Every event was chosen so that a real harness can produce it. The target first harness is Claude Code; the notes below come from its hooks reference (https://code.claude.com/docs/en/hooks) as of October 2026. Re-check that page before building, since hook events and fields change between versions.

## Architecture

```
Claude Code ──hooks (type: "http")──▶ Lookout local server ──WebSocket/SSE──▶ Lookout web UI
     ▲                                        │
     └──────── MCP server (Lookout tools) ◀───┘   (agent pushes questions, evidence, phases;
                                                   UI answers flow back as tool results)
```

- **Hooks → server.** Claude Code supports HTTP hooks that POST each event's JSON to a URL, so a local server can receive everything without shell scripts. Every event carries `session_id`, `transcript_path`, `cwd` and `hook_event_name`. Inside a sub-agent, events also carry `agent_id` and `agent_type`.
- **MCP server.** Things hooks can't express (questions with options, evidence, phases, widget content) need tools the agent calls. Lookout exposes them as an MCP server.
- **UI.** Today's prototype page, with the replay engine swapped for a live event stream.

## Hook events per widget

| Lookout feature | Source |
| --- | --- |
| Live activity, Terminal | `PreToolUse` / `PostToolUse` / `PostToolUseFailure` (`tool_name`, `tool_input`, `tool_use_id`). Bash commands and output come from the Bash tool's input and response. |
| Diagram: files touched, "agent here" | File paths in `tool_input` of Read, Edit, Write; `FileChanged` for watched files |
| Flow mode boxes | Main box: the transcript (prompts, agent messages, tool calls grouped). Sub-agent boxes: `SubagentStart` (with `agent_id`, shown as the ID chip), its tool events, `SubagentStop`. **Needs more than hooks:** "Connect another agent", messages to the main agent and follow-ups to a finished sub-agent all need a way to send input into the running session (for example a session driven through the Agent SDK); hooks are read-only |
| Docs section | `attach_evidence` for diagrams, comparisons and research; `PostToolUse` on `Write`/`Edit` of `PRD.md`, `spec.md`, `plan.md`; `SubagentStart`/`SubagentStop` for sub-agent reports ("Writing…" until it stops, then `last_assistant_message`) |
| Visual section | Screens the agent pushes to the superpowers visual companion (HTML files in its `screen_dir`, URL in `state_dir/server-info`). Plugin-only, not part of the base harness: hide the section when there's no `server-info`. |
| Worktree, branch, commit per agent | `cwd` in each hook payload (a sub-agent in its own worktree reports that path); branch and HEAD from `git -C <cwd> rev-parse --abbrev-ref HEAD` / `--short HEAD`; uncommitted count from `git status --porcelain`. |
| Agent families and ↔ links | Parent from `SubagentStart` (the spawning agent's `agent_id`); ↔ links from `SendMessage` tool calls whose recipient is another agent's ListAgents name, counted per pair. |
| Agents you started (separate families) | Other sessions in the same repo, listed by ListAgents with their own name and ref; their sub-agents come from that session's `SubagentStart` events. |
| Sub-agent lanes | `SubagentStart` opens a lane; tool events with that `agent_id` feed it; `SubagentStop` closes it, and its `last_assistant_message` is the returned summary |
| Worktree isolation | `WorktreeCreate` / `WorktreeRemove` |
| Plan board tasks | `TaskCreated` / `TaskCompleted` (when the agent uses its task tools) |
| Your prompts | `UserPromptSubmit` |
| Turn finished | `Stop` |
| Context inspector: instructions | `InstructionsLoaded` reports each CLAUDE.md or rules file with `load_reason` (session start, path glob match, nested traversal, include, compact) |
| Context inspector: compaction | `PreCompact` / `PostCompact` |
| Gate bar for permission prompts | `Notification` (for example `permission_prompt`, `idle_prompt`) and `PermissionRequest` |
| Session boundaries | `SessionStart` (`source`: startup, resume, clear, compact, fork), `SessionEnd` |

Hooks can also send context back to the agent (`additionalContext` in the JSON output), which is how a review comment typed in Lookout can reach the agent without the chat.

## MCP tools Lookout needs to provide (proposed)

| Tool | Purpose |
| --- | --- |
| `set_phase(phase)` | Agent reports phase changes; Lookout can require approval before Plan and Implement |
| `ask_user(question, options?, quick_replies?, parent?)` | Questions and option cards, including sub-questions. Blocks until answered; returns the answer. |
| `set_agenda(items)` | The list of questions the agent intends to ask |
| `update_question(id, summary, round?, status?)` | "Where we are" summary, rounds, parked status |
| `attach_evidence(question_id, type, title, content)` | Research results, diagrams (Mermaid or SVG), docs, tables |
| `record_decision(question_id, text, reason)` | Decisions; basis comes from what the user pinned |
| `record_outcome(decision_ids, destination, text)` | PRD, spec, plan or backlog items |
| `update_widget(widget_id, content)` | Content for agent-drawn widgets, following each widget's instruction |
| `list_widgets()` | Lets the agent see which widgets exist and their instructions and update modes |

## Context numbers

The session total is reliable from the transcript (token usage per turn). Per-item numbers (each file read, each tool output) have to be estimated by counting tokens of the content seen in hook events, so label them approximate. `/context` in Claude Code shows the real breakdown and is a good reference for categories.

## Superpowers

The Superpowers plugin (obra/superpowers) structures work into brainstorming, planning, test-driven implementation, sub-agent execution and review, which maps closely to Lookout's phases. Its brainstorming skill ships the Visual Companion (a local server that opens browser pages). A Lookout integration could replace that companion and use the skill boundaries as phase changes.
