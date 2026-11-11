# Library audit: archive and reorder tabs (2026-11-11)

Spec: docs/superpowers/specs/2026-11-11-archive-and-reorder-tabs-design.md

## 1. Tools Available

- Context7: NO. `ToolSearch` for `context7` returned "No matching deferred tools found". DEGRADED: WebSearch/WebFetch only.
- Bash is clamped to memory/git scripts; file reads done with Read/Grep/Glob.
- Manifests: none read (the spec adds no dependency; CLAUDE.md ground rule is vanilla JS, no deps). Existing CDN pins (marked, DOMPurify) are untouched by this spec.
- V-memory: prompt carried the recall block; its hits are about projects/notifications, none about drag-and-drop or libraries.
- Agent memory read: lookout-library-pins.md (2026-10-30 pins, treated as a lead only, not re-used).

## 2. Libraries Mentioned

| Name | Spec context | Current | Repo pinned | Last release | Maintenance | Status |
|---|---|---|---|---|---|---|
| (none) | Spec uses no library or SDK | n/a | n/a | n/a | n/a | OK |
| HTML Drag and Drop API (browser platform) | Reordering tabs by dragging, "native buttons" | Platform API | already used in `web/js/drag.js`, `web/js/layout.js` | n/a | Platform, not a dependency | OK with the caveat in 5 |
| localStorage keys `floss.showWfArch`, `floss.showProjArch` | Show-archived state | Platform | n/a | n/a | n/a | OK |

External APIs mentioned: only Floss's own `/api/workflows/*`, `/api/projects/*`. No third-party SDK.

## 3. API Signatures Verified

| Signature | Source | Result |
|---|---|---|
| `draggable="true"` makes any element draggable | MDN, HTML Drag and Drop API (fetched 2026-11-11) | Correct |
| A drop target must cancel `dragover` with `preventDefault()` or `drop` never fires | MDN, same page | Correct; the builder must do this on the tab row |
| `POST /api/workflows/order {project, ids}`, `POST /api/projects/order {ids}` | Project-internal, new | Not a library signature; no drift possible |
| Existing `POST /api/workflows/:id`, `POST /api/projects/:id` edits | Project-internal | Not verified here (Phase 1A's area) |

## 4. Critical Findings

None.

## 5. High-Priority Findings

None.

## 6. Medium Findings

- **M1. Mobile drag claim in the spec is stale or imprecise.** The spec says "HTML5 drag doesn't work on mobile Safari." Caniuse (via search result, 2026-11-11) lists Safari on iOS as supporting HTML5 drag and drop from iOS 15 on, up to 26.x. Evidence is split on finger input: a May 2026 testmuai guide says iOS Safari fires `dragstart`/`dragover`/`drop` for mouse, trackpad and Apple Pencil, and recommends a Pointer Events fallback for fingers; the timruffles/mobile-drag-drop README says native iOS 15+ support exists. No source found tests long-press finger drag on a 2026 iOS. Consequence: the spec's non-goal ("reordering there isn't required") is still safe, but the stated reason is wrong. The builder must not rely on "doesn't work" for behavior, because on an iPad with a pointer, or possibly with a finger, drag events will fire. Drag handlers must therefore be harmless when they do fire. Do not add a polyfill (violates the no-dependency rule and the spec's non-goal).
- **M2. Spec points to the wrong file for the drag pattern.** "Using existing `draggable` patterns from `web/js/layout.js`": `layout.js` only emits `draggable="true"` markup (lines ~152, ~169). The `dragstart`/`dragover`/`drop` listeners live in `web/js/drag.js` (lines ~51-115) as global `document` listeners. A new tab-reorder handler placed there would have to coexist with those listeners; per CLAUDE.md, listeners belong to the module that owns them. This is a code fact, not a library one; flagging because the spec relies on it.

## 7. Design Constraints for the Plan

MUST:
- Cancel `dragover` (`preventDefault()`) on the tab row, or `drop` will not fire.
- Treat HTML5 drag as available on any browser including iOS 15+; the reorder handlers must behave correctly if events fire on touch/pointer devices and must not break tab clicks or scrolling of the tab row at 400px.
- Keep the order drop logic keyed on the dragged tab's id, not on `dataTransfer` text (the existing `drag.js` listeners already set `text/plain` for other drags; a tab drag must not be mistaken for a mention/ref/image drag, and those listeners must not mistake a tab drag for theirs).
- Persist `archived`/`order` and `show archived` only with built-ins (JSON store, localStorage); no new dependency.

MUST NOT:
- Add a drag-and-drop library or polyfill (mobile-drag-drop, SortableJS, etc.).
- State in docs/decisions.md or app.md that "HTML5 drag doesn't work on mobile Safari"; say "reordering is not supported on touch" or "not tested on touch".
- Make `draggable="true"` on a tab swallow its click or text selection behavior unintentionally (MDN: a draggable element loses mouse text selection).

## 8. Open Questions for the Human

None that block. Optional: whether to word the non-goal as "not tested on touch" instead of "doesn't work" (see M1).

## 9. Knowledge Base Updates

Appended to `docs/superpowers/library-audit/_knowledge-base/floss-web-stack.md` under "Updated 2026-11-11 — archive and reorder tabs".
