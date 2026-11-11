# Domain audit: archive workflows and projects, reorder their tabs

Phase 1B, 2026-11-11. Spec: `docs/superpowers/specs/2026-11-11-archive-and-reorder-tabs-design.md`.

## 1. Domain(s) Identified

- **html5-drag-and-drop** (tab reordering with native `draggable`, cross-browser quirks, touch).
- **accessibility-reorder** (WCAG 2.2 SC 2.5.7 Dragging Movements).
- **archive-ux / ordered-list persistence** (reversible hide, server-held order with a full-list write).

No regulatory domain (no personal data, payments, health). Single-owner local tool.

## 2. Sources Consulted

- V-memory block in the prompt (projects spec/plan/archaeology, notifications spec). None covers archive or reorder; the projects spec confirms `projects/<id>.json` storage and `{t:'projects'}` broadcasts.
- Agent memory `domain-constraints-local-tooling.md` (localStorage per origin, storage event not fired in writer tab). Leads only.
- KB: `_knowledge-base/browser-native-esm.md` (localStorage facts, re-used). No KB file existed for drag and drop or reorder; created `_knowledge-base/html5-drag-reorder.md`.
- No Trigger 0 recon doc for this topic in `docs/superpowers/recon/`.
- Repo: `docs/decisions.md` lines 34, 41-42; `web/js/drag.js` (seven document-level `dragstart` listeners); `web/js/util.js:43` (`PER_WF`); `web/js/blocks/flow.js:24,75-76` (existing show-archived pattern).
- Fetched: [W3C Understanding SC 2.5.7](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements), [Mozilla bug 568313](https://bugzilla.mozilla.org/show_bug.cgi?id=568313), [WebKit bug 223596](https://bugs.webkit.org/show_bug.cgi?id=223596). caniuse.com fetch failed (DNS), so iOS status is from the WebKit bug only.
- Searched (not fetched): [Mozilla bug 725156](https://bugzilla.mozilla.org/show_bug.cgi?id=725156) (Firefox needs `setData` in `dragstart`), [WHATWG DnD](https://html.spec.whatwg.org/multipage/dnd.html), [Liveblocks on list ordering](https://liveblocks.io/blog/how-crdts-and-sync-engines-keep-realtime-lists-ordered-with-fractional-indexing), [openai/codex#30230](https://github.com/openai/codex/issues/30230) (archive confused with delete), [dev.to undo vs confirm](https://dev.to/137foundry/how-to-choose-between-confirmation-dialogs-undo-windows-and-soft-delete-patterns-1opj).
- Layer 3 (persona: one developer running many agents): a Reddit search returned no Reddit threads. The only persona-adjacent hit is one GitHub issue on the Codex app (isolated report, see section 4).

## 3. Domain Constraints the Brainstorm Probably Missed

- **MUST** call `e.dataTransfer.setData('text/plain', …)` in the tab `dragstart`. Firefox does not start a drag without it ([bug 725156](https://bugzilla.mozilla.org/show_bug.cgi?id=725156); also in the caniuse notes, which are secondary).
- **MUST** call `preventDefault()` in `dragover` on the drop target, or `drop` never fires. Also call it in `drop`, or a `text/plain` payload can make the browser navigate ([WHATWG DnD](https://html.spec.whatwg.org/multipage/dnd.html); MDN mirrors).
- **MUST** make the drag start reliably if the tab is a `<button draggable>`. Before Firefox 147, a drag that starts on a button's padding, border or `::before`/`::after` never fires `dragstart`. Only drags that start on inner content work. Fixed in 147: "is now draggable if the drag is started from the button itself" ([bug 568313](https://bugzilla.mozilla.org/show_bug.cgi?id=568313)). Either wrap the label in a full-size inner element, or accept that older Firefox fails.
- **MUST** make the tab `dragstart` mutually exclusive with the seven existing document-level `dragstart` listeners in `web/js/drag.js`. Each one matches on `closest(...)` (`[data-ref]`, `a.thumb`, grips, `.arrc`). A tab inside any of those, or a `data-ref`/`data-act` attribute shared with one, starts two drags at once. This is a lead for Phase 1A to verify.
- **MUST NOT** let a click fire after a drag. A drag of a tab that has `data-act` can end in a click that switches workflow. Browsers usually suppress the click after a real drag, but test it.
- **SHOULD** fix the spec's touch claim. "HTML5 drag doesn't work on mobile Safari" is out of date: [WebKit 223596](https://bugs.webkit.org/show_bug.cgi?id=223596) (Enable the drag and drop API on iPhone) is RESOLVED FIXED, and the reporter commented "This appears to be fixed on iOS 15!" (2021-09-23). This is one comment, not an Apple release note. On iOS 15+ a long press on a `draggable` tab can start a native drag. The non-goal ("reordering there isn't required") still holds, but the 400px check should confirm that a long press or tap on a tab does not start a broken drag or swallow the tap.
- **MUST** handle a 400 from the order route as normal, not as an error. The full-list rule means any create, delete, move or archive broadcast between `dragstart` and `drop` makes the page's list stale. The page must then re-render from the latest `{t:'workflows'}`/`{t:'projects'}` state and not keep a local order. Full-list writes are last-writer-wins between browsers ([Liveblocks](https://liveblocks.io/blog/how-crdts-and-sync-engines-keep-realtime-lists-ordered-with-fractional-indexing)). That is acceptable for one owner, and fractional indexing would be over-engineering here.
- **MUST** build the drag list from the server-side id set, hidden archived ones included, not from the visible DOM. The spec already says this. The domain point is that the DOM never holds the hidden items, so a list built from the DOM always gets a 400 once anything is archived.
- **MUST NOT** put the new toggle keys under `PER_WF`. `floss.showWfArch` and `floss.showProjArch` are page-wide by design. The current regex `^floss\.(…|showArch|…)(\.|$)` does not match them (verified, `web/js/util.js:43`). Keep it that way, and don't name them `showArch.*`.
- **SHOULD** keep archive one click to undo, as the spec's anti-goal says. Practitioner guidance: archive must read as a reversible hide, with Delete kept separate ([openai/codex#30230](https://github.com/openai/codex/issues/30230), isolated report). Confirming a reversible action is friction ([dev.to](https://dev.to/137foundry/how-to-choose-between-confirmation-dialogs-undo-windows-and-soft-delete-patterns-1opj), single article). The spec confirms only when agents are running. Keep that narrow; don't confirm every archive.

## 4. Common Traps in This Domain

- Drop marker flicker. `dragenter`/`dragleave` fire on child elements, so a marker toggled on `dragleave` flickers. Compute before/after from `clientX` against the target's rect in `dragover` instead. This is engineering practice, not a cited source.
- Drag image and opacity. The browser snapshots the element at `dragstart`, so a style change made synchronously in `dragstart` can end up in the ghost image. Defer it with `setTimeout`/rAF. This is practitioner lore with no source fetched, so treat it as a lead.
- A `dragend` that never fires when `dragstart` does heavy work ([Mozilla 1421333](https://bugzilla.mozilla.org/show_bug.cgi?id=1421333), seen in search results only). Keep `dragstart` cheap and don't render inside it.
- A broadcast re-render during a drag replaces the dragged node, and in some engines the drag then dies with no `dragend`. Floss re-renders on SSE broadcasts, so defer the top-bar re-render while a tab drag is live, or tolerate a lost drag. This is an inference from how `render()` works; the plan should test it.
- Archive confused with delete (Codex app issue above, isolated report). Button copy should say what happens: "Archive workflow" plus the running-agents count already does that.

## 5. Regulatory / Compliance Notes

- None binding. WCAG 2.2 SC 2.5.7 (AA) reads: "All functionality that uses a dragging movement for operation can be achieved by a single pointer without dragging, unless dragging is essential or the functionality is determined by the user agent and not modified by the author." Its sortable-list example: "A sortable list of elements may, after tapping or clicking on a list element, provide adjacent controls for moving the element up or down" ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements)). Floss is a personal local tool with no conformance obligation.
- **Conflict.** The usual way to meet 2.5.7 is move arrows, and `docs/decisions.md` explicitly rejected them: "Move left/right arrows on each chat in the POC: never asked for; chats are reordered by dragging" and "Move left/right arrows on layout blocks in the POC: removed" (lines 41-42). Drag-only reordering therefore matches owner precedent and fails 2.5.7. The spec's "beyond what native buttons give" phrasing suggests native buttons provide some reordering. They provide none, so tab reorder is drag-only and pointer-only.

## 6. Recent Breaking Changes (last 12 months)

- Firefox 147 made `<button draggable>` drag from the button itself ([bug 568313](https://bugzilla.mozilla.org/show_bug.cgi?id=568313)). On older Firefox, button tabs drag only from their inner content. The change helps the spec, but it only applies on 147+.
- No other relevant breaking change found for the DnD API in 2025-2026.

## 7. Design Constraints for the Plan

1. Tab `dragstart` sets `dataTransfer.setData('text/plain', <id>)` and `effectAllowed='move'`. Row `dragover` and `drop` both call `preventDefault()`.
2. The tab drag handler must not overlap any existing `dragstart` listener in `web/js/drag.js`. A tab drag must not also start a block, chat, ref or thumb drag, and a tab must not carry `data-ref`.
3. If tabs are `<button>`s, every point of the tab must start a drag in Firefox below 147 (inner element that fills the button), or the plan states that it only supports 147+.
4. The ids for `POST …/order` come from page state (all ids, archived included), never from visible DOM nodes.
5. A 400 from the order route re-syncs from server state silently. No error toast and no optimistic order kept.
6. A broadcast that arrives mid-drag must not leave a stuck drop marker or a half-applied order. The plan names how this is handled (defer the re-render or abandon the drag).
7. A drag must not also trigger the tab's click or switch action.
8. `floss.showWfArch` and `floss.showProjArch` stay outside `PER_WF`.
9. The confirmation appears only when agents are running or have an open ask. Plain archive and unarchive are one click with no dialog.
10. The spec's line that HTML5 drag doesn't work on mobile Safari is corrected to "not required on touch" (iOS 15+ does support it). At 400px, check that tapping a tab still switches workflow.

## 8. Open Questions for the Human

1. Is drag-only reorder acceptable, with no single-pointer or keyboard alternative? This fails WCAG 2.5.7 but matches decisions.md's rejection of move arrows. (Recommended default: yes, drag-only, consistent with lines 41-42.)
2. Must reorder work on Firefox below 147, or is the current Firefox enough?

## 9. Knowledge Base Updates

- Created `docs/superpowers/expert/_knowledge-base/html5-drag-reorder.md`: DnD cross-browser rules, the Firefox 147 button change, iOS 15 iPhone support, the WCAG 2.5.7 wording, and the full-list order trade-off.
