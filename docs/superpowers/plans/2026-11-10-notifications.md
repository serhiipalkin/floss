# Notifications Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Chrome notification when Floss is in the background and a bell with a mini-layout map when a block needs Serhii, both jumping to the block.

**Architecture:** A pure, import-free module holds pending state (one item per block). `sse.js` reports changes to a browser-side module that fires `Notification`s, keeps the bell and opens a read-only mini-layout dialog. One shared go-to function (extending `blkShow` in `web/js/blocks/graph.js`) serves notification clicks, the bell dialog and Arrange's `arrgo`.

**Tech Stack:** Vanilla JS, browser Notification API (no service worker, no library), Node built-in test runner.

**Spec:** `docs/superpowers/specs/2026-11-10-notifications-design.md`. Audits: `docs/superpowers/archaeology/2026-11-10-2026-11-10-notifications-design.md`, `docs/superpowers/expert/2026-11-10-2026-11-10-notifications-design.md`, `docs/superpowers/library-audit/2026-11-10-2026-11-10-notifications-design.md`.

## Global Constraints

- No dependencies, no build step, no service worker; `localhost` secure context only.
- Colors only from `web/css/theme.css` custom properties, defined for light and dark.
- Copy is sentence case, plain and specific.
- Listeners live in the module that owns them; `web/js/main.js` import order is listener order.
- Detect events only in the SSE `apply` path, never in render, `requestAnimationFrame` or timers (a hidden tab runs none of them reliably).
- Never diff across a snapshot: a snapshot (first load or reconnect) resets the baseline; asks open at that moment become bell items without a notification.
- Guard Notification: `'Notification' in window`, `permission === 'granted'`, `try/catch` around `new Notification`, no `actions`, tag always set, `renotify: true`.
- `requestPermission()` (Promise form) only inside the "Enable notifications" click handler.

## Changes from the spec (audit findings, Serhii to check)

- "Agent asks a question" means an AskUserQuestion item (`k === 'ask'` with `qs`) **and** tool-permission prompts (`k === 'ask'` without `qs`), per Serhii. Permission prompts' label is "needs permission"; both target the asking chat.
- Work happens in its own worktree off main (agent-45's Projects branch is unmerged and overlaps `sse.js`, `dialogs.js`, `docs/app.md`; whoever merges second rebases). On a snapshot, Projects may write layout localStorage before our hooks run, so `notifyReset` must read state only after the snapshot handler finishes.
- Notes dropped from phase 1 (the user's own "New note" would notify; not free).
- "Created" = a doc or visual id not in the previous list; a new version of a visual (new `-vN` id of a known file) does not count. Docs are derived from agent writes, so an edit of an unseen `.md` counts as created.
- Notify when `document.hidden || !document.hasFocus()` (Chrome not frontmost counts as background).
- Notification body is the agent name plus "asks a question" / the file name plus "created"; a second event on the same block re-alerts (`renotify`).
- "On screen" = any part of the block is in the viewport (a block taller than the window must be able to clear).

## Review Focus

- Reconnect with asks already open: bell items, no notification.
- Ask answered while a notification is showing: that notification closes, bell item clears.
- Block taller than the viewport: counts as seen when partly visible.
- Archived agent, or agent under an archived parent, asks: nothing.
- Permission `denied` or no `Notification` API: bell still works, panel explains.

---

### Task 1: Pending-state logic

**Files:**
- Create: `web/js/notify-pending.js` (no imports; no DOM, no localStorage)
- Test: `test/unit/notifications.test.mjs`

**Interfaces:**
- Produces:
  - `type Item = { block: string, kind: 'ask' | 'doc' | 'visual', label: string, key: string }` (`key` = ask request id or file id; unique per event)
  - `emptyPending(): Map<string, Item[]>` (block id -> items)
  - `addItem(p, item): { added: boolean }` (false if `key` already present)
  - `clearKey(p, key): string[]` (returns block ids that became empty)
  - `clearBlock(p, block): string[]` (returns keys removed)
  - `newFiles(prevIds: string[], nextIds: string[]): string[]` (ids in next, not in prev)
  - `openAsks(agents): Item[]` (one item per open AskUserQuestion across agents; `block` is `'chats'`; skips archived agents and agents under an archived parent; `agents` is `S.agents`)

- [ ] **Step 1: Write failing tests** in `test/unit/notifications.test.mjs`: `addItem` twice with one key returns `added:false` the second time; `clearKey` on the last item of a block returns that block id; `clearBlock` returns removed keys; `newFiles(['a'], ['a','b'])` equals `['b']`; `openAsks` ignores an ask with state not `open`, an ask without `qs`, an archived agent, and a child of an archived agent.
- [ ] **Step 2: Run** `node --test test/unit/notifications.test.mjs`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement** the functions above in `web/js/notify-pending.js`. Open state is whatever `ASKED[it.state]` treats as not answered in `web/js/blocks/conversation.js`; mirror that check by reading it, do not import it.
- [ ] **Step 4: Run** the same command. Expected: PASS, output clean.
- [ ] **Step 5: Commit** `web/js/notify-pending.js test/unit/notifications.test.mjs` with "Notifications: pending-state logic".

### Task 2: One shared go-to

**Files:**
- Modify: `web/js/blocks/graph.js` (`blkShow`), `web/js/layout.js` (`arrgo` handler, ~line 185)

**Interfaces:**
- Produces: `export function goTo(block: string, chatId?: string): void` in `web/js/blocks/graph.js`. It: opens the chat first when `chatId` is given (via `openChat`, then focuses `[data-draft="<id>"]`, as `arrgo` does today); adds the block to the current view if missing (as "Add to this view" does); expands it if collapsed (`UI.coll`) and unfolds its row/column; then `scrollIntoView({behavior:'smooth', block:'start'})` and `flash`. It does not close dialogs.

- [ ] **Step 1: Make `arrgo` call `goTo`** after `closeDlg()`; its behaviour for chat cards (`.arrg`) and block cards stays the same.
- [ ] **Step 2: Add `goTo`** with the behaviour above, extending `blkShow` rather than duplicating it.
- [ ] **Step 3: Run** `npm test && npm run check:ui && npm run check`. Expected: all pass, no golden change.
- [ ] **Step 4: Probe** on `FLOSS_PORT=3199 FLOSS_HOME=$(mktemp -d) npm start`: Arrange, click a collapsed block's card; it expands and scrolls. Click a chat card; its message box is focused.
- [ ] **Step 5: Commit** "Go-to extends blkShow; Arrange uses it".

### Task 3: Detection, notification and bell

**Files:**
- Create: `web/js/notifications.js`
- Modify: `web/js/sse.js` (call into `notifications.js` from `apply`), `web/js/main.js` (import after `sse.js` consumers; keep listener order), `web/index.html` (bell button left of Theme, `aria-label` with the count, hidden at zero), `web/css/base.css` and `web/css/theme.css` (bell and count; the working tree has uncommitted edits in both, so edit around them and commit only your hunks)

**Interfaces:**
- Consumes: Task 1 functions; Task 2 `goTo`.
- Produces from `web/js/notifications.js`:
  - `notifySeen(prev: {docs, visuals}, next: {docs, visuals}): void` and `notifyAsks(): void`, both called by `apply`; `notifyAsks` runs after any `agent`, `item` or `items` patch and recomputes via `openAsks(S.agents)`, so answered asks clear.
  - `notifyReset(): void` called on `snapshot`: rebuilds pending from `openAsks`, no notifications.
  - Doc/visual events use the same workflow/phase/pin filters as the Docs and Visuals blocks (`wfFiles()` in `web/js/blocks/files.js`), so the target block lists the file.
  - Pending is recomputed on workflow, phase, layout and archive changes.
  - A block counts as seen when `IntersectionObserver` reports any intersection and the tab is visible and focused; then its items clear and its notification closes (`Map<block, Notification>`, `close()`).
  - Chats share block id `chats`, so the notification `tag` for an ask is `chat:<agentId>` and its go-to passes `chatId`; docs and visuals use the block id.

- [ ] **Step 1: Add the bell markup and CSS**; the count badge reads the pending size; hidden when zero.
- [ ] **Step 2: Implement `notifications.js`** per Interfaces. Notify only when `document.hidden || !document.hasFocus()` and permission is `granted`; otherwise just add the item. `onclick`: `window.focus()`, then `goTo` once the tab is visible; do not `preventDefault`.
- [ ] **Step 3: Wire `sse.js`**: capture previous `docs` and `visuals` before assignment, call `notifySeen`; call `notifyReset` on `snapshot`; call `notifyAsks` after agent/item/items patches.
- [ ] **Step 4: Probe with Playwright** (grant `notifications` for `http://localhost:3199`): inject an ask with `qs` into a fixture agent; the bell shows 1; answer it, the bell hides; reload with an open ask, bell shows 1 and no `Notification` is constructed (stub the constructor in the page to count).
- [ ] **Step 5: Run** `npm test && npm run check:ui && npm run check`. Expected: all pass.
- [ ] **Step 6: Commit** "Notifications: detection, browser notification and bell".

### Task 4: Mini-layout dialog

**Files:**
- Modify: `web/js/layout.js` (extract the card/row skeleton `arrangeHTML` uses into a function that takes `readOnly` and a highlight set; `arrangeHTML` calls it with `readOnly: false`), `web/js/dialogs.js` (new dialog kind `notify`; add it to the `dlgOk` guard so Ctrl+Enter does nothing; wide class; repaint hook on pending changes), `web/js/notifications.js` (bell click opens it), `web/css/dialog.css`, `web/css/theme.css` (pulse reusing existing `@keyframes pulse`, `prefers-reduced-motion` respected), `tools/ui-check.mjs` (new acts in SAFE; ask injection), `docs/app.md`, `README.md` (code-map line)
- Test: extend the Task 3 probe

**Interfaces:**
- Consumes: Task 1 pending map, Task 2 `goTo`.
- Produces: `openNotify(): void` in `web/js/notifications.js`.

- [ ] **Step 1: Extract the shared card skeleton** in `layout.js`; Arrange output stays byte-identical (run `npm test`; goldens unchanged, and `drag.js` still works in Arrange).
- [ ] **Step 2: Build the dialog**: title "Needs you"; the read-only map (no drag, remove or add controls, no "Drag a block here" text); blocks with pending items filled and pulsing, others dimmed; the Chats card also marks the asking chat's title. Card click closes the dialog and calls `goTo(block, chatId)` then clears that block's items. Above the map: "Enable notifications" while permission is `default`; when `denied`, "Chrome is blocking notifications for this page" plus a note that macOS System Settings > Notifications must also allow Chrome. Re-read permission on every open.
- [ ] **Step 3: Repaint** the open dialog when pending changes (dialogs do not follow SSE).
- [ ] **Step 4: Probe** in light, dark and 400px width: bell opens the map; click a pulsing card; the page scrolls to that block and it flashes; no `pageerror`.
- [ ] **Step 5: Run** `npm test && npm run check:ui && npm run check`. Expected: all pass, output clean.
- [ ] **Step 6: Commit** "Notifications: mini-layout dialog".
