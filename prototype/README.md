# Lookout prototype

Lookout is a companion UI for working with coding agents. Classic IDEs show you code; agent tools show you a chat stream. Lookout shows what the agent is doing, why, and how the project fits together: a brainstorm you can trace, phases, live widgets, a context inspector and a sub-agent monitor.

This folder holds the **clickable prototype** from the prototyping phase (the app it led to is at the repo root): a single HTML page driven by a scripted replay of an agent adding OAuth login to a web app. No backend, no build step.

## Run the prototype

Open `index.html` in a browser. That's it.

If you prefer a local server (some browsers restrict `file://`):

```sh
npx serve .      # or: python3 -m http.server 8000
```

The page loads two Google Fonts (IBM Plex Sans and Mono) and falls back to system fonts offline.

## Smoke test

```sh
npm install
npm run check
```

`tools/check.cjs` loads the page in jsdom, opens a question workspace, switches views, restarts the replay and answers every question until the agent reaches implementation. It fails on any script error.

## Repository map

| Path | What it is |
| --- | --- |
| `index.html` | The whole prototype: styles, markup, replay engine, widgets |
| `docs/concept.md` | Problem, concept, layout, phases, widget catalog |
| `docs/brainstorm.md` | The brainstorm model: thread/tree, workspaces, evidence, traceability |
| `docs/prototype-internals.md` | How the code is organized and how to change it |
| `docs/data-sources.md` | How each widget maps to real Claude Code data (hooks, MCP, transcript) |
| `../docs/prior-art.md` | How VS Code + Copilot, Antigravity, Cursor and Claude Code handle agents and sub-agents |
| `../docs/decisions.md` | Product decisions so far and the feedback behind them |
| `docs/roadmap.md` | Next steps and open questions |
| `CLAUDE.md` | Instructions for coding agents working in this repo |
| `tools/check.cjs` | jsdom smoke test |
