# Lookout

Lookout is a companion UI for working with coding agents: a local server that runs several `claude` CLI agents, lets them fork sub-agents and message each other, and a web page to chat with them and watch their work (files, changes, git graph, tasks, visuals).

## Run

```sh
node server/main.js        # http://localhost:3100
npm run poc:restart       # restart detached, logs to logs/server.log
```

How it works, its HTTP API and where it keeps data: `docs/app.md`.

## Repository map

| Path | What it is |
| --- | --- |
| `server/` | The server (`main.js`) |
| `web/` | The page (`index.html`) |
| `mcp/relay.js` | MCP relay that lets agents message each other |
| `test/` | `npm test`: characterization tests against a fixture store |
| `docs/app.md` | How the app works, its HTTP API and where it keeps data |
| `docs/decisions.md` | Product decisions so far and the feedback behind them |
| `docs/prior-art.md` | How other agent tools handle agents and sub-agents |
| `docs/superpowers/` | Specs, plans and audits |
| `prototype/` | The clickable prototype from the prototyping phase, with its own docs and check |
| `CLAUDE.md` | Instructions for coding agents working in this repo |
