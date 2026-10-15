# Working on Lookout

Read `README.md`, then `docs/decisions.md` (what the owner has asked for and rejected), then `docs/prototype-internals.md` before changing code.

## What this project is right now

A prototype for exploring UI ideas, not a product. The owner iterates by clicking through the page and reacting. Optimize for:

- **Fast iteration on ideas.** A change the owner can click is worth more than a clean abstraction.
- **A realistic opening state.** The page opens mid-session with real-looking data, never an empty shell.
- **Traceability.** Every decision should be traceable back to the discussion and evidence behind it and forward to what it produced (outcomes, plan steps). Don't add features that break this chain.

## Ground rules

- Keep the prototype a single self-contained HTML file with no build step, unless the owner asks for a framework. Libraries, if ever needed, come from a CDN with a pinned version.
- All colors come from the CSS custom properties at the top of the `<style>` block. Light and dark themes are both defined there; never add a color that works in only one theme.
- The replay is fake data, but every event in it should correspond to something a real agent harness can report (see `docs/data-sources.md`). Don't invent capabilities the real data can't support without flagging it.
- Copy is sentence case, plain and specific. Buttons say what they do ("Accept outcomes and start planning", not "Submit").
- Questions and option cards are **not** draggable widgets. They live in fixed places: the Brainstorm discussion and the "Needs you" block. The owner asked for this explicitly.

## Verify before you hand back

1. `npm run check` passes (script errors fail it).
2. Open the page and click through the thing you changed in both light and dark mode, and at a narrow (about 400px) width.
3. Press Restart, then Play, and let the replay run past the part you changed. The replay pauses at questions; answer them.

## Where things are in `prototype/index.html`

Search for these comment markers:

- `/* ---------- replay engine ---------- */` session state, event helpers, the scripted timeline (`RAW1`, `RAW2`)
- `/* traceability: question -> decision -> outcome -> plan step */` Q/D/O/E links and highlighting
- `/* tree mode: ...` the decision-tree view of the brainstorm
- `/* funnel: ...` the funnel panel at the top of the brainstorm board
- `/* ---------- widgets ---------- */` widget renderers and their re-render keys
- `/* ---------- canvas ---------- */` layout and per-phase presets
- `/* ---------- events ---------- */` all click handling (event delegation on `data-act`)
