# Working on Floss

Floss is the app in `server/`, `web/` and `mcp/`; see `README.md` (code map) and `docs/app.md` (how it works). The clickable prototype and its rules live in `prototype/` (`prototype/CLAUDE.md`). Read `docs/decisions.md` (what the owner has asked for and rejected) before changing behavior.

## Ground rules

- Vanilla HTML, CSS, JS and Node built-ins only: no dependencies, no build step. Browser libraries already in use (marked, DOMPurify) come from a CDN with a pinned version.
- Server: features never import `server/http/router.js`; shared state lives in `server/store/state.js` and changes only in place or through its setters.
- Page: each block in `web/js/blocks/` renders itself and registers its own actions with `on()`; `web/js/main.js` imports modules in an order that is listener order, so keep new listeners in the module that owns them.
- All colors come from the CSS custom properties in `web/css/theme.css`; light and dark are both defined there; never add a color that works in only one theme.
- Copy is sentence case, plain and specific. Buttons say what they do.

## Verify before you hand back

1. `npm test`, `npm run check:ui` and `npm run check` pass, output clean. Goldens (`test/golden/`) change only on purpose: `UPDATE_GOLDEN=1 npm test`, then read the diff.
2. Test on a second instance, never the one on port 3100: `FLOSS_PORT=3199 FLOSS_HOME=$(mktemp -d) npm start`.
3. Click through what you changed in light and dark mode and at about 400px width.
