# Floss

Floss is a companion UI for working with coding agents: a local server that runs several `claude` CLI agents, lets them fork sub-agents and message each other, and a web page to chat with them and watch their work (files, changes, git graph, tasks, visuals).

Vanilla HTML, CSS and JavaScript in the browser, Node built-ins on the server: no dependencies, no build step.

## Run

```sh
npm start                 # http://localhost:3100
npm run restart           # restart detached, logs to logs/server.log
```

Env: `FLOSS_PORT` (3100), `FLOSS_HOME` (`~/.floss`), `FLOSS_MODEL` (`haiku`), `CLAUDE_BIN` (`claude`). How it works, its HTTP API and where it keeps data: `docs/app.md`.

## Check

```sh
npm test                  # characterization and unit tests (node:test)
npm run check:ui          # loads the page in headless Chromium and clicks through it
npm run check             # the prototype's smoke test
```

## Code map

| Path | What it is |
| --- | --- |
| `server/main.js` | Starts and stops the server; nothing else |
| `server/config.js` | Env, paths, the fixed arguments every `claude` process gets |
| `server/store/` | Shared state, workflow files, restore (rebuilds chats from the logs) |
| `server/agents/` | `claude` processes, the stream-json reducer, delivery, permissions, actions, their routes |
| `server/http/` | Router, SSE, snapshot, the page's own files |
| `server/projects/` | Projects: the store, the one-time migration from workflows that had none, routes |
| `server/{workflows,visuals,templates,repos,changes,git,files,tasks,render}/` | One folder per feature, each with its routes |
| `web/index.html` | The page shell |
| `web/app/` | The install manifest and app icons: Chrome's "Install Floss" opens it in its own window |
| `web/css/` | Styles by section; `theme.css` holds every color, light and dark |
| `web/js/main.js` | The page's entry: imports every module in order, then boots |
| `web/js/{layoutmap,projlayout}.js` | The project layout: which layout keys it holds (pure), and capturing, applying, saving and resetting it |
| `web/js/blocks/` | One module per block: renders it and registers its own `data-act` actions |
| `web/js/notifications.js`, `web/js/notify-pending.js` | What needs you: the bell, its "Needs you" map and Chrome notifications; the pending state as pure functions |
| `web/js/{dlgnav,nearest}.js` | The keyboard in a dialog of cards (Needs you, Arrange blocks, Arrange chats): its Alt key, the arrows and Enter; the nearest card in a direction (pure) |
| `mcp/relay.js` | MCP server that lets agents list and message each other |
| `test/` | Fixture store, goldens, unit tests |
| `tools/` | Restart script, UI check |
| `docs/` | How the app works, product decisions, prior art, specs and plans |
| `prototype/` | The clickable prototype from the prototyping phase, with its own docs and check |
