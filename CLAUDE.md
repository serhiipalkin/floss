# Working on Lookout

Lookout is the app in `poc/` (server, page, MCP relay); see `README.md` and `poc/README.md`. The clickable prototype and its rules live in `prototype/` (`prototype/CLAUDE.md`). Read `docs/decisions.md` (what the owner has asked for and rejected) before changing behavior.

A refactor into modules is in progress: `docs/superpowers/specs/2026-10-30-floss-refactor-design.md` and `docs/superpowers/plans/2026-10-30-floss-refactor.md`.

## Ground rules

- Vanilla HTML, CSS, JS and Node built-ins only: no new dependencies, no build step.
- All colors come from the CSS custom properties; light and dark themes are both defined there; never add a color that works in only one theme.
- Copy is sentence case, plain and specific. Buttons say what they do.

## Verify before you hand back

1. `npm test` and `npm run check` pass.
2. Test on a second instance, never the one on port 3100: `POC_PORT=3199 POC_HOME=$(mktemp -d) node poc/server.js`.
3. Click through what you changed in light and dark mode and at about 400px width.
