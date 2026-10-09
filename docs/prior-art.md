# Prior art (researched October 2026)

## VS Code + GitHub Copilot

- Agent sessions run locally, in the background (Copilot CLI) or in the cloud, all listed in one sessions view. Claude and Codex agents can run alongside Copilot.
- Sub-agents run in their own context and return a focused result. Several can run in parallel.
- In the Chat view, a running sub-agent is a collapsed tool call showing the agent name and current activity; selecting it shows the prompt, tool calls and result.
- In the Agents window, sub-agents are read-only chats inside the session. The indicator shows model, elapsed time and active tool call, and a sub-agent can be opened side by side with its parent.
- Docs: https://code.visualstudio.com/docs/agents/run/subagents, https://code.visualstudio.com/docs/copilot/agents/overview

## Google Antigravity

- Agent-first IDE with an Editor view and a Manager view ("mission control") to start, monitor and redirect several agents across workspaces.
- Agents publish Artifacts instead of raw tool traces: task lists, implementation plans, screenshots, browser recordings, test results. You comment on artifacts while work continues.
- An Inbox lists conversations and pending approvals.
- Docs: https://codelabs.developers.google.com/getting-started-google-antigravity

## Cursor 3

- Agents Window built around agents rather than files, for running and watching several agents at once.
- Each local agent works in its own Git worktree (configurable per project); a diffs view lets you stage, commit and open a PR from the Agents Window.
- Sub-agents exist for delegation within one agent's work.

## Claude Code

- Hooks for every stage of the agent loop, including `SubagentStart` / `SubagentStop`, with `agent_id` and `agent_type` on events fired inside sub-agents. See `data-sources.md`.
- The context window explainer (https://code.claude.com/docs/en/context-window) inspired the context inspector: what loads before you type, what each file read costs, what you do and don't see in your terminal, how sub-agents keep reads out of your context.

## What Lookout takes and adds

| From | Taken |
| --- | --- |
| VS Code | Status pill (model, elapsed, active tool), read-only sub-agent transcript |
| Antigravity | Inbox-style "needs you", artifacts and evidence over raw traces |
| Cursor | Worktree per agent, view diff |
| Claude Code docs | Context breakdown and the "what you see vs what the agent sees" framing |

Added by Lookout: a shared timeline for parallel sub-agents, a traceable brainstorm (evidence → question → decision → outcome → plan step), thread and tree views of the discussion with blocked and ruled-out branches, question workspaces with parking, and phase-specific widget layouts with standing instructions.
