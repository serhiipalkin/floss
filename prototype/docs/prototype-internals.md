# Prototype internals

Everything lives in `prototype/index.html`: a `<style>` block with design tokens, a small static shell, and one `<script>` (an IIFE, vanilla JS, no dependencies).

## Design tokens

Defined on `:root` at the top of the style block, redefined for dark mode under `@media (prefers-color-scheme: dark)` (guarded by `:root:not([data-theme="light"])`) and again under `:root[data-theme="dark"]`. Use only these tokens for color.

- Surfaces and text: `--bg`, `--surface`, `--surface-2`, `--line`, `--line-2`, `--fg`, `--muted`, `--faint`
- Accent (agent, selection): `--accent`, `--accent-bg`
- Status: `--ok`, `--warn`, `--bad` and their `-bg` tints; sub-agents and research use `--sub`, `--sub-bg`
- Context categories: `--k1` … `--k9`
- Type: IBM Plex Sans (`--sans`) and IBM Plex Mono (`--mono`)

## State

- `S`: the replay session. Rebuilt by `init()` on Restart. Key fields: `t` (simulated seconds), `phase`, `playing`, `gate` (id of the question the main agent is blocked on), `act` (activity log), `files`, `ctx` (context items), `subs` (sub-agents), `plan`, `qs` (questions), `dec` (decisions), `out` (outcomes), `evid` (evidence), `rv` (review queue), `tests`, `term`, `agenda`.
- `UI`: view state that survives Restart where it makes sense: viewed phase, follow toggle, highlighted ref (`hl`), discussion mode (`bsMode`), open workspace (`ws`), tree selection (`tsel`), drafts and validation errors.
- `LAY`: widget layouts per phase plus pinned widgets. `presets()` returns the defaults; "Reset layout" restores them.

## Replay engine

- The timeline is `RAW1` (brainstorm and plan, simulated times as written) and `RAW2` (implementation onward; 8 seconds are added to each time). They're merged and sorted into `SCRIPT`.
- Each entry is `[time, fn]`. `fn` mutates `S` through helpers: `act`, `addCtx`, `rd` (read), `ed` (edit), `sh` (shell), `say`, `phase`, `spawn`, `st` (sub-agent tool call), `stop`, `decide`, `outcome`, `ask`, `round`, `addEv`, `planSet`.
- `later(dt, fn)` schedules dynamic events relative to now (used for answers that trigger follow-up work, like research).
- `step()` runs every 250 ms while playing: it advances `S.t` by `0.25 × speed × 3` and runs due events. If a question gates the main agent, time freezes until you answer. `autoGate()` turns a question with `waitGate` into the gate when nothing else is gating.
- `ask(q)` posts a question. Main-agent questions gate; sub-agent questions put that sub-agent in "Needs input" while the main agent continues.
- `answer(id, value, text)` records the answer, runs the handler in `ANS[id]`, creates backlog items for blocked options, and releases the gate.
- On load, the page fast-forwards the replay to simulated second 96 with default answers (`FF`), then opens on the Brainstorm board. Restart and Play to run it live.

## Rendering

- `render(force)` updates the top bar, context panel, Brainstorm board (`boardHTML`), the "Needs you" block (`needsHTML`), and the widget grid (`renderGrid`).
- Each widget body has a `key(w)` function. A body re-renders only when its key changes, which keeps text inputs from being wiped while the replay runs. If you add state that a widget displays, add it to that widget's key.
- The board has its own composite key in `render()`. Same rule.
- All clicks go through one delegated handler on `document` that reads `data-act` (and `data-q`, `data-id`, `data-ref`, `data-i`). Add new actions there.

## Recipes

**Add a widget type:** add an entry to `WK` (name, description, color token, default instruction), a body function, a case in `key()`, and an entry in `BODY`. It appears in the palette automatically.

**Add a brainstorm question:** add an `ask({...})` entry to `RAW1` with `bs:1`, `n`, `title`, `pre`, `text`, and either `opts` (each with `k`, `t`, `d`, `pro`, `con`, `rej`, optional `block:{short,text,ev,revisit}`) or `quick`. Add an `ANS.<id>` handler that calls `decide(...)`, `agentSay(...)` and `outcome(...)`. Add it to `S.agenda`, and give the fast-forward a default in `FF`.

**Make a question heavy:** set `heavy:1`, push it to `S.qs` directly with `st:'discuss'`, add `round()` entries, attach evidence with `addEv()`, and set `st:'parked'` while research runs. Set `st:'open'` and `waitGate:1` when it's ready for a decision. See the Q2 entry in `RAW1`.

## Docs, visuals, decisions and outcomes column (every phase)

- `#sbar` is the right column of `.cols` inside the canvas, next to `.cmain` (Chats on top, then the board), on every phase. It is one tall panel (`.sbp`, sticky below the top bar) with tabs (`SBS`: Docs, Visual, Decisions, Outcomes, each with a count and a dot for items added since you last looked at that tab). `UI.sbTab` is the open tab, saved as `lookout.tab`; `UI.seen` drives the dots and is reset after the opening fast-forward.
- Drag the divider (`#csplit`) or use the arrow keys on it to resize; the width (`--sbw`, 240px up to the page width minus 420px) is saved as `lookout.sbw`.
- At 720px and narrower the column drops below the main content and the divider hides.
- Clicking a D or O reference switches to the matching tab before scrolling to the item.

## Docs

- `S.docs` holds everything the agent writes for you to read. `mkDoc(group, kind, key, title, {src, ev, sub, st, meta})` adds one; `docUp(key, {...})` updates it (for example `st:'gen'` → `'ready'` when the sub-agent stops). Groups and their icons are in `DG`, kinds in `DKIND`.
- The Docs section lists docs by group, newest group first. `UI.doc` is the doc on stage: `stageHTML` replaces the Discussion panel, and "‹ Discussion" (`unstage`) brings it back. Opening a doc from another phase switches to Brainstorm.
- A new main-agent question in follow mode, `openws`, `gobs`, `tothread` and refs that point into the discussion all clear `UI.doc`, so questions always come back to their fixed place.

## Visuals

- `S.vis` holds pages the agent wrote to explain something (the replay shares `V1` during Q2). `visPage(v)` builds a self-contained page (write-up, animation, a live slider) with its own light and dark tokens; `openVis` opens it in its own window from a Blob URL and keeps the handle in `VWIN`. The row shows "Open in another window" while that window is open; the 250ms timer re-renders so a closed window is noticed.
- Picks inside a visual don't feed back into the session yet; questions are still answered in their fixed place.

## Flow mode

- `UI.bsMode==='flow'` renders `flowHTML()`: one lane per family (`.flanes`, `UI.fcols` families per row). A lane is the parent card (`mainBox`) with its sub-agents stacked under it as rows (`subTree`/`subBox`); a sub-agent's own sub-agents sit in a nested `.frows` rail under it, so position alone shows parent and child. `S.links` ({from,to,n}) are agent-to-agent messages by name and render as ↔ chips (`flinks`, `fjump` → `flowJump`). Clicking a row opens that agent as a sub-chat.
- The chat (`#chat`, `chatHTML()`) sits above the Brainstorm board and has its own render key. `UI.chats` (agent ids) are laid out `UI.chatCols` per row; the first is the main chat (⤢ moves another one first). Each shows the full conversation with a composer; "New agent" / "New sub-agent" (`UI.nsel.kind`) open a `'new'` column; a new agent (`topAgent`, `top:true`) is a root with its own lane, a new sub-agent comes from the "New sub-agent of this agent" button in a chat (`chatsub`), which fixes its parent (`UI.nsel.parent`). The column (`newCol`: model and effort in `UI.nsel`, task draft `f-new`; `startNew` spawns the agent via `userAgent` and swaps the column to it), a box click fills the focused column (`UI.chatFocus`). Both the board and the chat re-render through `swapHTML()`, which keeps a draft's focus and each conversation's scroll.
- The agent ID chip opens `openAgent()`: name, ref, status, parent and context, the fields the harness's agent list reports. The name is derived from the task (`aname`).
- "Connect another agent" (`openConnect` → `userAgent`) and messages (`flowSend`) run on wall-clock timers guarded by the session object, so they work while the replay is paused and do nothing after Restart.
- `render()` keeps focus and the caret in a `data-draft` textarea across board re-renders, and keeps each box's conversation scrolled to the bottom unless you scrolled up.

## Known shortcuts

- The comparison table and write-path diagram in Q2's evidence are hard-coded (`cmpTable`, `writePath`) and shared by `evCard` and the docs stage.
- Diagrams are hand-drawn SVG per type; only the architecture map, data model and change impact react to replay state.
- Token counts are illustrative.
- Layout changes are kept in memory only (notes persist in `localStorage`).
