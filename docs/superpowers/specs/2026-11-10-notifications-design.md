# Notifications: browser notification and bell (phase 1)

## Intent
Serhii works in other tabs while agents run. He wants to know when something needs him or appeared, and get to the right block in one click. Phase 2 (depends on the Projects feature, still in development) is out of scope and will be specified later.

## Goals
- A Chrome notification when the Floss tab is in the background. Clicking it brings the tab forward, scrolls to the block and focuses it.
- A bell in the top bar (left of "Theme") when the tab is visible: a count of items whose block is off-screen. Hidden at zero.
- Clicking the bell opens a mini layout: a thumbnail map of the real block arrangement. Blocks with pending items are filled and pulsing; clicking one scrolls to it and focuses it.

## Non-goals
- No push when the Floss tab is closed (page notifications only).
- No notification history, settings page, sounds or per-event toggles.
- No phase 2 / project-level notifications.

## Events (phase 1)
Serhii's list, plus my assumption marked as such:
- An agent asks a question (an `ask` item in a chat, waiting for an answer) -> that chat block.
- A doc is created -> Docs block (the new file).
- A visual is created -> Visuals block (the new file).
- (My call, unconfirmed) Notes created use the same path as docs and visuals via `filesSeen`; include only if free.

## Behaviour
- **Where a block is:** blocks are `#live [data-blk="<id>"]`; chats are `c:<agentId>` columns. The target of an event is a block id.
- **Hidden tab** (`document.hidden`): fire `new Notification(title, { body, tag: <blockId> })`. The tag makes a later event for the same block replace the earlier bubble. `onclick`: `window.focus()`, then the same go-to as the Arrange card (`arrgo` in `web/js/layout.js`: scroll into view, flash; for chats, focus the message box).
- **Visible tab:** if the target block is not fully in the viewport, add an item to the bell; otherwise do nothing (you can see it).
- **Clearing:** an item clears when you jump to its block via the bell or a notification, or when its block is on screen. For a question, it also clears when answered. The bell hides at zero.
- **Permission:** Chrome allows asking only from a click, so the bell panel carries an "Enable notifications" button while permission is `default`. Denied: say so in the panel in plain words; the bell still works.
- **Mini layout:** reuse the Arrange dialog's rendering of rows and columns (`arrangeHTML` in `web/js/layout.js`), read-only: no drag, no add/remove, cards for blocks with pending items highlighted, others dimmed. Card click = go to the block (existing `arrgo`). Must work in light and dark (theme custom properties only) and at about 400px.

## Constraints
Vanilla JS, no dependencies. Each block registers its own actions with `on()`. A new module for notifications is imported in `web/js/main.js` in listener order. Colors from `web/css/theme.css`. Sentence-case copy. Verify per `CLAUDE.md` (tests, `check:ui`, second instance on 3199, light/dark, 400px).

## Calls made by the designer (not discussed with Serhii; check these)
- **Unit of the bell:** one item per block, not per event. Several events for one block show once; the count is the number of blocks needing you. Pending state is kept independently of how an event was delivered, so a notification fired while the tab was hidden still lands in the bell on return if its block is off-screen. An open question stays pending until answered, even after you scroll away and back.
- **Go-to:** for a chat, open it if it is closed (as `openChat` does) and focus its message box; for Docs or Visuals, scroll to the block and flash it only. Do not open the file. If the block is missing from the current view's layout, add it (as "Add to this view" does); if collapsed, expand it.
- **Archived agents or agents in another workflow:** no notification, no bell item.
- **Mini layout:** a dialog (like Arrange), opened from the bell, read-only: no drag, no remove, no add. For chats, the Chats card is highlighted as a whole, and the asking chat's title is highlighted inside it. Clicking a card goes to the block and closes the dialog. The permission button and the denied message sit at the top of this dialog.
- **Created** means an id not present in the previous list, never in the initial snapshot. Edits and deletes do not notify. Notes notify the same way as docs and visuals.
- **Tests:** unit tests for the pending-state logic (pure functions, no DOM) in `test/`, plus a Playwright probe of the bell and mini layout in light, dark and 400px, per the `probe-live-page-with-playwright` practice. No new goldens unless the snapshot changes.

## Left to the builder
Detecting the question event (SSE `item` updates with `k === 'ask'` and an open state), de-duplicating events seen in the initial snapshot (no notifications for state that already existed on load), the exact pulse styling, and where the permission button sits.
