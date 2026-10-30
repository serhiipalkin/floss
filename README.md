# Lookout

Lookout is a companion UI for working with coding agents: a local server that runs several `claude` CLI agents, lets them fork sub-agents and message each other, and a web page to chat with them and watch their work (files, changes, git graph, tasks, visuals).

## Run

```sh
node poc/server.js        # http://localhost:3100
npm run poc:restart       # restart detached, logs to poc/logs/server.log
```

How it works, its HTTP API and where it keeps data: `poc/README.md`.

## Repository map

| Path | What it is |
| --- | --- |
| `poc/` | The app: `server.js`, `index.html`, `mcp-relay.js` |
| `docs/decisions.md` | Product decisions so far and the feedback behind them |
| `docs/prior-art.md` | How other agent tools handle agents and sub-agents |
| `docs/superpowers/` | Specs, plans and audits |
| `prototype/` | The clickable prototype from the prototyping phase, with its own docs and check |
| `CLAUDE.md` | Instructions for coding agents working in this repo |
