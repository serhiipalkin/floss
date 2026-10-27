# Lookout overview

Lookout is a companion UI for working with coding agents. IDEs show you code and agent tools show you a chat stream. Lookout shows what the agent is doing, why it's doing it, and how the project fits together. It stays open for the whole life of a feature, from brainstorm to ship, so it's more than a one-off brainstorm screen.

## The problem it solves

Once coding agents arrived, the hard part of the job moved. Today's tools don't help you:

- see what each agent and sub-agent is doing right now, and why
- think a feature through with the agent and keep that reasoning
- trace a decision back to the discussion behind it and forward to what it produced
- stay in control of several agents at once

## Two pieces in this repo

| | Prototype (`prototype/`) | Live POC (`poc/`) |
| --- | --- | --- |
| What it is | A clickable page driven by a scripted replay (an agent adds OAuth login to a web app) | A small multi-agent orchestrator that drives the real `claude` CLI |
| Runs on | Static HTML, no backend, no build step | `node poc/server.js`, then http://localhost:3100 |
| Used for | Exploring UI ideas: phases, widgets, traceable brainstorm, context inspector | Proving the ideas against real Claude Code sessions |
| Status | Reference design | Throwaway, but everything it shows is real data |

### Prototype

- **Phases:** Brainstorm, Plan, Implement, Test, Review and Ship. A stepper shows where the agent is and which phase you're looking at.
- **Canvas of widgets:** diagrams, file activity, the context inspector, the sub-agent monitor and more. Each phase has its own layout, and every widget carries a standing instruction the agent keeps it in line with.
- **Traceable brainstorm:** question → decision → outcome → plan step, as a thread or a decision tree.
- **"Needs you":** questions and option cards sit in fixed places and are never draggable.

### Live POC

- **Workflows:** groups of agents. Each one has its own folders, open chats and current phase, and they're all saved under `~/.lookout/<repo-slug>/`.
- **Agents:** you can start new agents, fork sub-agents off a running one, and watch the sub-agents Claude Code starts on its own (nested to any depth).
- **Discussion flow:** a tree of every agent's box. Click one to open its chat (up to 3 columns). It supports search and archiving.
- **Agent-to-agent messages:** a zero-dependency MCP relay (`poc/mcp-relay.js`) gives every agent `list_agents` and `send_to` tools.
- **Layout blocks:** Chats, Discussion flow, Docs, Visual, Decisions and Outcomes. You can move them, collapse them and resize their columns. Visual lists the brainstorming visual-companion pages agents wrote and opens them in a floating panel. Docs lists the Markdown documents agents wrote. Git graph shows a repo's commits with branch lanes, like VS Code's or JetBrains' Git log; click a commit for its files and diffs.
- **Persistence:** the server owns all state and the page gets live patches over SSE. Restarting the server brings every agent back as stopped, and messaging a stopped agent resumes its session.

## Where to read next

| Doc | Covers |
| --- | --- |
| `README.md` | How to run the prototype and the smoke test |
| `poc/README.md` | POC features, CLI flags, persistence and stream quirks |
| `docs/concept.md` | Layout, phases, widget catalog |
| `docs/brainstorm.md` | Brainstorm model and traceability |
| `docs/data-sources.md` | How each widget maps to real Claude Code data |
| `docs/decisions.md` | What the owner asked for and rejected |
| `docs/roadmap.md` | Next steps and open questions |
