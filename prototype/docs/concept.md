# Concept

## Problem

Developer work changed once coding agents arrived. Classic IDEs are built around files; agent tools are built around a chat stream. Neither helps you:

- see what the agent is doing right now and why,
- think a feature through with the agent and keep the reasoning,
- learn the project's architecture as a side effect of working on it,
- stay in control of several agents and sub-agents at once.

The starting inspiration was the Visual Companion in the Superpowers plugin for Claude Code: during brainstorming it opens a browser tab with option cards, graphs and layouts. Lookout is "a visual companion with more features", present for the whole life of a feature, not one brainstorm.

## Shape of the product

A local web UI next to the agent, fed by the agent harness's events. It can later be embedded in VS Code as a webview panel. No VS Code fork is needed: everything here fits in a local server plus a web page, with an optional thin extension for jump-to-file and editor decorations.

### Layout

- **Top bar:** product mark, current branch, the phase stepper, a compact context bar, replay controls (prototype only).
- **Gate bar:** appears under the top bar when the agent is paused waiting for you, or a sub-agent needs an answer.
- **Palette:** a rail of widgets you can drag onto the canvas (or click).
- **Canvas:** a 3-column grid of widgets. Each phase has its own layout. In Brainstorm, a fixed discussion board sits above the grid.

### Phases

Brainstorm, Plan, Implement, Test, Review, Ship.

- The stepper shows done phases (green), the agent's current phase (blue), upcoming (muted) and the one you're viewing (outlined).
- "Follow agent" switches the canvas layout as the agent moves on. Clicking another phase turns it off.
- Each phase has a preset layout; you can change it, and widgets marked "Show in all phases" appear everywhere.
- In a real harness, the agent reports phase changes (for example through an MCP tool such as `set_phase`), and approval gates sit between phases (approve the outcomes, approve the plan).

### Widgets (palette)

Each placed widget carries an **instruction for the agent** ("Use Sequence diagram to show the auth flow"), an update mode (Live, On each step, When I ask), a size and an optional "all phases" pin. The instruction is a standing contract: the agent keeps that widget up to date.

| Widget | What it shows |
| --- | --- |
| Diagram | Architecture map (modules light up when touched, "agent here" marker), sequence, data flow, change impact, data model, state machine. Type is chosen in the widget header. |
| Live activity | Every tool call from the agent and sub-agents, with filters |
| Plan board | Plan steps with live status and the brainstorm outcome each one came from |
| Sub-agents | Parallel lanes on a shared timeline, status, model, elapsed time, live tool calls, returned summary, tokens saved |
| Decision log | Decisions with reason, source question, evidence and outcomes |
| Outcomes | What the brainstorm produced and where each item landed (PRD, spec, plan step, backlog) |
| Review queue | Diffs per file; approve, or send a comment back to the agent |
| Test results | Latest run, failing tests, history |
| Context inspector | The full context breakdown (see below) |
| Terminal | Commands the agent and sub-agents ran, with output |
| Notes | Your notes, plus the PR draft the agent writes in Ship |

Questions, approvals and option cards are deliberately **not** widgets (see `../../docs/decisions.md`).

### Context inspector

Modeled on the Claude Code docs' context window page (https://code.claude.com/docs/en/context-window).

- Collapsed: a thin segmented bar in the top bar, colored by category, with total tokens, percentage, and a dashed auto-compact marker.
- Expanded: legend that doubles as a filter, items split into "Loaded before you typed" and "This session", per-item tokens and whether you saw it in your terminal, a detail panel (sub-agent results show how many tokens stayed in the sub-agent's own context), pinned items (spec and plan, re-provided after compaction).

### Sub-agent monitor

Borrows from VS Code (status pill with model, elapsed time, active tool call; read-only transcript), Antigravity (inbox-style "needs input", artifacts instead of raw traces) and Cursor (worktree isolation, view diff). New here: all sub-agents on one shared timeline, so you see what ran in parallel and how long something waited for you.

### "Needs you"

Outside Brainstorm, open questions (plan approval, a sub-agent asking something) appear as a block at the top of the canvas and disappear when answered.

The Brainstorm discussion is described in `brainstorm.md`.
