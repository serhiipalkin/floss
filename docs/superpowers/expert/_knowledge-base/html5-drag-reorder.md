# HTML5 Drag Reorder Knowledge Base

Maintained by Compound V Phase 1B advisor. Append at the bottom on each pass.

---

## Updated 2026-11-11 — archive and reorder tabs

- Firefox does not start a drag unless `dragstart` calls `dataTransfer.setData`. Source: [Mozilla bug 725156](https://bugzilla.mozilla.org/show_bug.cgi?id=725156) (seen in search results 2026-11-11).
- `drop` fires only when `dragover` was cancelled with `preventDefault()`. Cancel `drop` too, or a dropped `text/plain` payload can make the browser navigate. Source: [WHATWG DnD](https://html.spec.whatwg.org/multipage/dnd.html) and MDN mirrors (2026-11-11).
- `<button draggable>`: before Firefox 147, a drag started on the button's padding, border or pseudo-elements fires no `dragstart`, and only inner content drags. Fixed in Firefox 147. Source: [Mozilla bug 568313](https://bugzilla.mozilla.org/show_bug.cgi?id=568313), fetched 2026-11-11.
- iPhone Safari: the DnD API is enabled from iOS 15 ("This appears to be fixed on iOS 15!", reporter comment 2021-09-23). It was iPad-only before that. Source: [WebKit bug 223596](https://bugs.webkit.org/show_bug.cgi?id=223596), fetched 2026-11-11. A claim that HTML5 drag doesn't work on mobile Safari is out of date.
- WCAG 2.2 SC 2.5.7 Dragging Movements (AA) requires a single-pointer, non-dragging alternative. Its sortable-list example is adjacent move up/down controls. Source: [W3C Understanding 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements), fetched 2026-11-11. In Floss, `docs/decisions.md` (Rejected) removed move arrows, so drag-only reorder is a deliberate owner choice that does not conform.
- Order persistence trade-off. Writing the full list with a complete-set check is simple and last-writer-wins, and it rejects stale lists. Fractional indexing avoids concurrent collisions but is overkill for a single user. Source: [Liveblocks](https://liveblocks.io/blog/how-crdts-and-sync-engines-keep-realtime-lists-ordered-with-fractional-indexing) (2026-11-11).
