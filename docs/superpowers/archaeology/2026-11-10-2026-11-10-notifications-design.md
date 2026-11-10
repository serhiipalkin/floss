# Notifications (bell + browser notification, phase 1) Code Archaeology

Spec: `docs/superpowers/specs/2026-11-10-notifications-design.md`. V-memory returned only Projects-feature documents and the refactor audit (nothing on notifications); the `projects` archaeology/expert docs were not relied on. Context7 tools are not available to this agent; Phase 4 is covered by `docs/superpowers/library-audit/_knowledge-base/web-notifications-api.md` (Phase 1C) and not re-verified here. No server change is needed: everything the feature reads already reaches the page (`web/js/sse.js` `apply`). Working tree has uncommitted edits to `web/css/base.css` and `web/css/theme.css` (git status), which this feature will also touch.

## 1. Matrix

Dimensions the existing code branches on that decide "is there a block, where, and is it visible".

| Dimension | Values | Where it branches | Spec covers? |
|---|---|---|---|
| Event kind | `ask` item with `qs` (AskUserQuestion), `ask` item without `qs` (a tool permission prompt "Allow Bash?"), doc, visual, note | `server/agents/permissions.js:11`, `web/js/blocks/conversation.js:103-106` | NO. Spec says "agent asks a question", detection is `k === 'ask'` and open. That also fires for every permission prompt. Decide, do not leave to the builder |
| Chat placement | open in Chats (`curChats()` and `inWf`), moved to block `c:<id>` (`inBlock`), not open at all, sub-agent (`builtin`, read-only, never in `openChats`) | `state.js:21,26`, `chats.js:92-99` | Partly. "Closed: open it as `openChat` does" yes; "block id = `c:<id>`" only for the moved case. Chats in the Chats block map to block `chats`, which has no per-chat id |
| Agent scope | other workflow, archived (`UI.arch`, page-only, `isArch`), archived parent (`archUp`) | `state.js:24`, `flow.js:23`, `repos.js:17` | Yes in words; `archUp` (parents too) is the existing predicate, spec says only "archived agents" |
| File ownership | doc/visual `agent` null (written by Bash or outside Floss), agent in another workflow, root agent's `phase` view != current view, pinned from another view, archived file (`UI.varch`) | `docs.js:14,23-24` (`wfFiles`) | NO. The Docs/Visual block lists only `wfFiles(blk)`. A file the block would not list must not notify |
| Note scope | `n.wf === UI.wf` (note carries its own `wf`, unlike docs/visuals) | `notes.js:13` | NO |
| Block on view | in `UI.lay`; not in `UI.lay` (parked in hidden `off` div); collapsed (`UI.coll`); in a folded column (`UI.cc.c`) or row (`UI.cc.r`); in a different phase view (layout is per workflow and per view) | `layout.js:21-43,70-83`, `blkShow` `graph.js:145` | Partly: "add if missing, expand if collapsed". Folded columns/rows not mentioned |
| Tab state | `document.hidden`; visible and window unfocused (hidden=false); visible and block on screen; visible and off screen | only `floating.js:111` reads `document.hidden`; no `visibilitychange` listener anywhere | Partly (see 5.2) |
| Permission | `default`, `granted`, `denied`, API absent (non-secure origin) | none: `Notification` appears nowhere in `web/` or `server/` | `default` and `denied` yes; absent no |
| Delivery path | SSE patch kinds: `snapshot` (initial and every reconnect), `item`, `items`, `agent`, `docs`/`visuals`/`notes` | `sse.js:15-31` | Left to builder; see section 2 |

Tested-cell warning: `test/fixtures/home/logs` contain no `can_use_tool` request (grep count 0), so no fixture has an open `ask`. The ui-check can exercise the bell only if the probe injects an ask; the empty cell (bell hidden) is the only one the fixture reaches.

## 2. Shared State

**`S.agents[id].items[i]` (an ask).** Set by `sse.js:18` `a.items[p.i] = p.item`, an in-place overwrite: the previous item is gone by the time any code after `apply` runs. A "newly open" detector must read the old item before the assignment inside `apply`, or key on `rid` in a seen-set. `p.t === 'items'` (`sse.js:19`, server `reducer.js:81` on `/clear`) replaces the whole array and drops open asks without any `item` patch: pending items must clear then. `p.t === 'agent'` keeps items (`sse.js:17`). `p.t === 'snapshot'` rebuilds `S.agents` from scratch (`sse.js:16`, `agents: {}`) on page load and on every EventSource reconnect, so "no notification for initial snapshot" also has to cover reconnects, and asks already open in a snapshot need a rule (bell item or not). Server sets `state: 'open'` in `permissions.js:11`; leaves it via `askEnd` to `allowed|always|answered|denied|withdrawn|ended`; `asksEnd` closes all on process exit and on restart replay (`reducer.js:20,37`, `restore.js:39`). "Cleared when answered" must be "state !== 'open'", not "state === 'answered'".

**`S.docs` / `S.visuals` / `S.notes`.** Set only as whole-list replacements (`sse.js:22,24,26`), prev captured for `filesSeen(prev, next, kind)` (`floating.js:94`), which is the one existing "new vs previous list" seam. Server `poll.js` re-scans every 2 s (`main.js:84`) and emits on any JSON difference, so a mtime change re-sends the full list. Properties per kind:

| List | id | wf known from | Writer | "Created" means |
|---|---|---|---|---|
| docs | `fileId(file)` md5/16 (`ids.js:4`) | `A(v.agent)`; entry has no `wf` | last agent with a Write or Edit of that path in its chat (`visuals.js:16-20`) | first time ANY agent Writes or Edits an `.md` (editing an existing README makes it "created"); also re-fires if the file is deleted and recreated |
| visuals | `fileId(file)` | `A(v.agent)`, `agent` may be null | same, via `by[rel(file)]` | a new FILE: each update is a new `-vN.html` with a new id (`floating.js:25-31`) |
| notes | `fileId(file)` | `n.wf` | none (user-created via "New note" too, `notes.js:15`) | a new file under `notes/<wf>/` |

**`UI.wf`, `UI.view`, `UI.lay`, `UI.coll`, `UI.cc`, `UI.arch`.** All read at paint time and all change on workflow switch (`switchWf`, `wfLook`) or phase change (`viewLoad`, layout per workflow AND per view, `layout.js:70-83`). Pending state derived from them (is this chat in this workflow, is it archived, which block id hosts it) cannot be frozen when the event arrives; it must be recomputed on switch, or an item raised in workflow A is wrong after switching to B. Note `UI.arch` is a global (not per-workflow) localStorage key `floss.arch`.

**`UI.dlg`.** `arrangeHTML` dereferences `UI.dlg.fold` (`layout.js:161`) with no null guard; any call while `UI.dlg` is null throws. `openDlg(d)` sets it. The dialog is a static string: `openDlg` re-renders only on user action or on a `tpls` snapshot (`sse.js:36`), so a mini layout left open while pending items change goes stale.

**`document.hidden`.** Read at `floating.js:111` only. No code reacts to a tab becoming visible; "land in the bell on return" (spec, designer calls) needs either a `visibilitychange` listener or evaluation on the next patch.

## 3. Sibling Code

**`arrgo` + `arrangeHTML` (`layout.js:147-165,185-192`).** Entry gate: `on('arrgo')` fires from any `[data-act=arrgo]` card. It decides chat vs block by `!!b.closest('.arrg')` (the "Arrange chats" grid), calls `closeDlg()` first, then for a chat `openChat(id)` plus a `requestAnimationFrame` focus of `[data-draft=id]`; for a block it only `scrollIntoView` + `flash`. Findings:
- It does not add a block missing from the view, nor expand a collapsed one. `blkShow` (`graph.js:145`) does both plus scroll and flash; `openChat` already routes to `blkShow('c:<id>')` for chats in their own block (`chats.js:93`) but then does NOT focus that block's message box (the focus rAF in `arrgo` runs for any `.arrg` chat; fine) and ignores folded columns/rows.
- For a block parked in `off` (hidden div) or inside a folded column, `scrollIntoView` is a no-op: silent failure, no flash.
- For the Chats card in the main Arrange form, `arrgo` goes to block `chats` and stops. The spec's "highlight the asking chat's title inside the Chats card" and "focus the asking chat" have no existing path: the title spans (`layout.js:156`) carry no id.
- Latent: `openChat` (`chats.js:94-95`) when 3 chats are open does `l.pop()`, closing the last open chat. If that chat has a pending ask, opening the asking chat from the bell silently removes another pending item's host block. (Existing behaviour of any "open" action, but notifications make it routine.)
- `arrangeHTML` as rendered is a drag UI: `draggable="true"`, `data-arr`, the `.arrx` remove button, "Add column/Remove row/Add row", `addHTML()`, "Done", h2/p copy about dragging, and CSS `dialog.css:16` prints "Drag a block here" in any `.arrcol` without `[data-arr]` children, `dialog.css:20` sets `cursor:grab`, `dialog.css:4` gives columns `minmax(150px,1fr)` per column (a 3-column layout is wider than a 400px viewport; `.arrs` scrolls). `.dlg.wide` (1000px) applies only to `d.kind === 'arrange'` (`dialogs.js:89`). `drag.js:183,204,205` reopen the dialog on `dragend` only when `UI.dlg.kind === 'arrange'`.

**`filesSeen` (`floating.js:94-107`).** Natural seam (already given prev/next/kind for all three kinds) but it is the floating panel's iframe reloader and calls `show(shown)` at the end; a notification hook inside it couples two features and runs only for `docs|visuals|notes` patches, not asks.

**`fileOf`-style per-block predicates.** `wfFiles` (`docs.js:24`) is the single definition of "this file is listed in this block"; `myNotes` (`notes.js:13`) likewise. Spec's "block missing file" rule must reuse them rather than re-derive.

**Top bar.** `.top` is a flex-wrap bar (`base.css:18`); `#sum` is `flex:1` and has its `innerHTML` rewritten on every `paint()` (`render.js:61`); "Theme" is static markup (`index.html:25`). `paint()` returns early while `drag.chat` is set (`render.js:28`); `render()` is rAF-debounced.

**`router.js`.** `on(act, fn)` is a plain map assignment (`router.js:3`): a duplicate action name silently replaces the earlier handler. `on('arrgo')` is not exempt.

## 4. External APIs

Browser Notification API: see Phase 1C `docs/superpowers/library-audit/_knowledge-base/web-notifications-api.md` (secure-context only, `requestPermission` from a gesture, `tag` replacement silent without `renotify`). Not re-verified by this agent (no Context7). Local facts only: the repo has no existing `Notification`/`visibilitychange` use; `main.js:58` shows the feature-detect convention (`typeof EventSource !== 'undefined'`); the page is served by Floss's own HTTP server, so a LAN-IP origin is not a secure context and `Notification` may be absent.

## 5. Regression Surface

1. Arrange dialog (blocks and chats): any refactor of `arrangeHTML`/`arrgo` to share card rendering or go-to. If it breaks, users cannot rearrange layouts or jump from cards; `drag.js` delegates on `.arrcol`, `[data-arr]`, `.arrg`, `.arrrow`.
2. `sse.js apply`: if detection throws it aborts the patch, and `render()` after `main.js:62` still runs but `S` may be half-updated; every live update path depends on it. Wrap or keep detection side-effect free and after the state assignment.
3. `render.js paint`/`#sum`: bell inside `#sum` is wiped on each paint; bell as a sibling must not shift `.top` wrap at 400px.
4. `keys.js:18,34` and `dialogs.js:101`: `dlgOk` ignores Ctrl/Cmd+Enter only for `d.confirm || d.del || kind arrange || kind tpls`; any other `UI.dlg.kind` falls to the final `else` and POSTs `/api/agents/undefined/connect`. A new dialog kind that is not added to that guard sends a bogus request on Ctrl+Enter.
5. `openChat` (`chats.js:92`): go-to for closed chats changes `openChats` and, at 3, evicts a chat (persists to the workflow file via `setChats`).
6. `blkShow`/`addBlock`/`setLayout`: go-to that adds a missing block writes the view's layout to localStorage (`layout.js:89`); a burst of notifications must not repeatedly add blocks the user removed.
7. `floating.js filesSeen` and the 2 s `/api/fs/stat` interval: iframe reload logic on docs/visuals/notes patches.
8. `tools/ui-check.mjs`: clicks only `SAFE` acts (`ui-check.mjs:18`), presses Escape after each and fails on any pageerror or console error; a new act is not exercised unless added; a `Notification.permission` log or an uncaught `requestPermission` rejection becomes a console error.
9. `test/golden/*`: unaffected as long as no server field changes (spec adds none).

## 6. DRY Findings

- Go-to-block exists three times: `arrgo` (`layout.js:185`), `blkShow` (`graph.js:145`, adds, expands, scrolls, flashes), `openChat` rAF (`chats.js:98`), plus `jump` (`chats.js:101`) for flow boxes. Decision for the plan: extend `blkShow` (or one extracted helper) and have `arrgo`, the bell card and `Notification.onclick` call it; do not add a fourth.
- "Is this file shown in this view": `wfFiles` and `myNotes` exist; do not re-derive. "Archived chat incl. parents": `archUp` exists.
- Block display name: `$('#live [data-blk=..]').getAttribute('aria-label')` is already how `arrangeHTML` and `addHTML` read it ("Visual", not "Visuals": spec's "Visuals block" is `vis`, label "Visual"; Docs is `docs`, Notes is `notes`).
- Pulse animation: `@keyframes pulse` exists (`flow.css:30`) and `.fflash` uses `var(--warn)` (`flow.css:49`); `prefers-reduced-motion` already neutralises all animation (`dialog.css:36`).
- Card markup: extract the row/column skeleton from `arrangeHTML` into a function that takes a per-card renderer, instead of copying 20 lines of rows/columns/fold markup.

## 7. Design constraints for the spec

1. Define the event: does "agent asks a question" include tool permission prompts (`ask` without `qs`) or only AskUserQuestion (`qs` present)? State which, and what the notification body says for each. As written, "k === 'ask' and open" notifies on every permission prompt.
2. An ask is pending while `state === 'open'`; every other state clears it. Also clear when the host item disappears (`items` patch on `/clear`, `agent` removed) and when the agent is archived or leaves the current workflow.
3. Detection must run inside `apply` against the previous value (items are overwritten in place); dedupe asks by `rid`, not by index. Snapshots (load and every reconnect) must neither notify nor lose still-open asks; say whether an ask already open at load shows in the bell.
4. Pending state is derived from `S` plus current `UI.wf`/`UI.view`/layout and recomputed on workflow switch, phase change, layout change, archive toggle and snapshot. Do not store a block id at event time.
5. Doc/visual/note events notify only if the file is listed by the block now: `wfFiles(blk)` (`docs.js:24`) for docs and visuals, `myNotes()` for notes. Files with `agent === null` never notify (they show nowhere); files archived in `UI.varch` do not notify.
6. "Created" for visuals is the first version of a visual: dedupe by `verKey` (`floating.js:27`), or every `-vN` update notifies, contradicting "edits do not notify". For docs state that first Write or Edit by an agent counts (an edit to an existing file appears as created); the spec's "edits do not notify" is not what the data supports.
7. Notes are not free: the user's own "New note" click creates a file, which would notify the user of their own action. Either exclude notes from phase 1 (recommended by the evidence) or suppress notes created by `noteadd`.
8. Block id mapping must be explicit: chat open in Chats -> `chats` plus which chat; chat in its own block -> `c:<id>`; chat not open -> open it (and say what happens when 3 are open, since `openChat` evicts one). Docs -> `docs`, Visuals -> `vis`, Notes -> `notes`.
9. One go-to function shared by `arrgo`, the bell cards and `Notification.onclick` (`window.focus()` first). It must add a missing block, expand a collapsed one, unfold a folded column or row if the block sits in one, and then scroll, flash and (for chats) focus the message box. `arrgo` closes the dialog first and detects chats by `.arrg`; the mini layout is not `.arrg`, so it needs its own card action.
10. "Off-screen" needs a definition: fully-in-viewport can never be true for a block taller than the viewport (Chats is up to `innerHeight - 40` plus header; Docs grows unbounded), so such an item never clears. Also state what counts for a block in `off`, a collapsed block, a block behind the floating panel `#vf`, and a chat scrolled inside its own column.
11. Hidden-tab rule: `document.hidden` is false for a visible-but-unfocused or occluded window, so a user on another monitor gets only the bell. Say whether that is accepted (the spec's intent is "other tabs"). Pending items raised while hidden must be evaluated when the tab becomes visible (needs a `visibilitychange` handler, none exists).
12. Mini layout: do not call `arrangeHTML` as is. It requires `UI.dlg` non-null, emits drag/remove/add controls, the "Drag a block here" empty-column text, grab cursors and 150px-minimum columns. Reuse only the row/column skeleton; give the dialog its own `kind` and add that kind to the `dlgOk` guard (`dialogs.js:101`), the wide-dialog class (`dialogs.js:89`) and the dragend checks only if shared. The Chats card needs a per-chat element carrying the chat id so the asking title can be highlighted and focused.
13. The open mini layout must repaint when pending state changes (a stale pulsing card whose chat was just answered); today open dialogs do not follow SSE.
14. Bell is static markup in `.top` next to Theme, outside `#sum` (which is rewritten every paint); its count and hidden state update from one function called after `apply` and after layout/scroll changes, not from `paint()` early-returns (`drag.chat`). It must wrap cleanly at 400px.
15. Every new `data-act` name must be unique (single-map `on()`); every new colour comes from `theme.css` (both themes); pulse reuses `@keyframes pulse` and respects `prefers-reduced-motion`.
16. Guard `typeof Notification === 'undefined'` (non-secure origin): the bell and permission copy must still work; `requestPermission()` is called only from the delegated click handler and its promise rejection handled (a rejection is a console error that fails `check:ui`).
17. Tests: no test under `test/` imports anything from `web/js` and `web/js/state.js` touches `localStorage` at import (`state.js:8`), so the pure pending-state module must import nothing from `util.js`/`state.js` and take `S`/`UI` slices as arguments, or the node unit test cannot load it. Add new acts to `SAFE` in `tools/ui-check.mjs` and inject an ask in the probe, since fixtures contain none.
18. Notification `tag` is the block id: two different chats are different blocks only when each is in its own `c:` block; chats inside the Chats block share block `chats`, so their notifications replace each other. Use a tag that includes the agent id for chats, while keeping the bell one-item-per-block as designed.

## 8. File Touch Map (for Phase 2 partitioning)

| File | Change | Shared |
|---|---|---|
| `web/js/notifications.js` (new) | pending state, detection, bell paint, permission, `Notification` | |
| `web/js/notify-pending.js` (new, import-free) | pure pending-state functions for node tests | |
| `web/js/sse.js` | call detection from `apply` with previous values | SHARED RESOURCE (every patch path) |
| `web/js/main.js` | import in listener order | SHARED RESOURCE (import order is behaviour) |
| `web/index.html` | bell markup next to Theme | SHARED RESOURCE |
| `web/js/layout.js` | extract card/row skeleton; `arrgo` uses shared go-to | SHARED RESOURCE (Arrange; `drag.js` depends on its markup) |
| `web/js/blocks/graph.js` | `blkShow` extended (or helper elsewhere) | SHARED RESOURCE (`openChat` and layout call it) |
| `web/js/blocks/chats.js` | `openChat` eviction note; export helper if needed | |
| `web/js/dialogs.js` | new dialog kind; `dlgHTML`, `openDlg` wide class, `dlgOk` guard | SHARED RESOURCE (dialog registry) |
| `web/js/keys.js` | only if the dialog needs keys | |
| `web/css/dialog.css`, `web/css/base.css`, `web/css/theme.css` | bell, pulse, mini layout, colours | SHARED RESOURCE; `base.css` and `theme.css` have uncommitted edits in the working tree |
| `tools/ui-check.mjs` | SAFE list, ask injection | |
| `test/unit/notifications.test.mjs` (new) | pure logic | |
| `docs/app.md`, `README.md` | code map line | |
