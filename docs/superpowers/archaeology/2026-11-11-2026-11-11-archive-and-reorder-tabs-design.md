# Archive workflows and projects, reorder tabs: Code Archaeology

Spec: `docs/superpowers/specs/2026-11-11-archive-and-reorder-tabs-design.md`.

V-memory: the prompt's recall block held the 2026-11-10 projects spec, plan and archaeology audit. I read that audit in full. Its constraint 11 ("workflows cannot be archived; `floss.arch` is per chat") is still true in the code, and `docs/decisions.md` #30 still ends "Workflows have no archive, so a project never hides one". Its file references to `web/js/workflows.js` are stale: that file changed while I was auditing (Alt+1-9 shortcuts, `projList`/`wfList`/`openProj` appeared). The code wins; everything below was read from the current tree. No third-party API is touched (Node built-ins, browser `localStorage`, HTML5 drag events), so Context7 was not used.

Working-tree note: `web/js/workflows.js` was edited by another session during this audit. Whoever owns those edits collides with this feature in the same file.

## 1. Matrix

| Dimension | Values | Where it branches | Spec handles? |
|---|---|---|---|
| Selected workflow's own flag | archived / not | new; none exists today (`rg archived server/` has no workflow hit) | Yes |
| Selected workflow's project flag | archived / not | new | Yes (rule "Archiving the selected project") |
| Show archived toggle (workflows row) | on / off, page-only | new `floss.showWfArch` | Yes |
| Show archived toggle (projects row) | on / off | new `floss.showProjArch` | Yes |
| Project's workflows after archiving | all visible / some archived / ALL archived | `projsHTML` count `n` (`workflows.js:72`) | Partly: chip opens Edit project, but no way back to those workflows (F1) |
| Where the change is seen | clicking browser / other browser (`{t:'workflows'}`, `{t:'projects'}`) / API / snapshot on load and reconnect | `sse.js:24-25`, `:41-42` | Patches only; snapshot is not listed (F3) |
| `order` present | all / some / none on a row | new; existing data has none | Yes |
| Workflow created | page dialog / `POST /api/workflows` with or without `project` / last-workflow auto-create `workflows.js:45` / first start `main.js:85` | `newWorkflow` -> `defaultProject` | Partly (F11) |
| Agent status counted for the warning | `working` / `waiting` / `stopped` / `done` / `error`; kinds `top`, `fork`, `builtin` | `delivery.js:61`, `reducer.js`, `restore.js:57` | Partly (F8) |
| Touch / narrow | HTML5 drag unavailable | n/a | Yes, declared out of scope |

## 2. Shared State

### 2.1 `workflows[id].archived` / `.order` (server)
- Written only through `edit` (`server/workflows/routes.js:10`), which assigns field by field behind `'x' in b` guards, then `emit({t:'workflows'})` + `save(w.id)`. A new `archived`/`order` would follow the same pattern.
- Round trip: `restore.js:25-26` spreads `...meta`, `wfFile` (`persist.js:25`) spreads `...w`; unknown fields persist with no persist change. Absent on every existing file.
- Not set: `newWorkflow` (`workflows.js:26`) builds the record with no `order`; `migrate.js:10` builds projects with no `order`. Both must stay valid ("absent order sorts after ordered", spec).
- Trap: Move to project (`routes.js:18`) changes `w.project` and leaves `order` untouched. An `order` of 0..n-1 from the old project collides with the new project's integers. Spec is silent on tie-break after a move.

### 2.2 `projects[id].archived` / `.order`
- `editProject` (`projects.js:47`) assigns `p.dirs = dirs; p.layout = layout;` unconditionally and `name` behind a guard. `archived` needs its own `'archived' in b` branch or a body of `{archived:true}` alone is fine but `{name}` alone must not clear it.
- `saveProject(id)` marks dirty; `flush()` writes `projects/<id>.json` from the object itself, so unknown fields persist.

### 2.3 Page-side selected workflow (`UI.wf`, `floss.wf`)
Set in exactly three places: `switchWf` (`workflows.js:26`), the fallback in `sse.js:41`, and boot (`state.js:8`). None is archive-aware. `projOf(wf)` (`state.js:21`) returns the project even when archived.

### 2.4 `floss.pwf` (last workflow per project)
Written by `remember` (`workflows.js:57-60`) on every `switchWf`. Read by `openProj` (`workflows.js:88-90`), which checks only that the id is in that project's list, not that it is non-archived.

### 2.5 `floss.showWfArch` / `floss.showProjArch`
Not matched by `PER_WF` (`util.js:43`: alternatives are `showArch|showDArch|showVArch`, each followed by `.` or end, so `floss.showWfArch` is a global key). That matches the spec's intent, but the spec's justification "like other show-archived toggles" is wrong: the existing three are per workflow (`wfLook`, `workflows.js:48`). These are the first global ones.

### 2.6 Server-side agent state for the warning
`a.status === 'working'` stays true while a permission prompt is open: `askAdd` (`permissions.js:8-14`) does not change status, `askEnd` only flips activity back (`:20`). `markIdle` sets `waiting` only when the turn result arrives (`delivery.js:60`). I found no path where an agent is `waiting` with an open ask, so "or have an open ask" adds nothing the `working` test misses. `restore` ends every ask on start (`asksEnd`, `restore.js:45`).

## 3. Sibling Code

### 3.1 Show-archived toggle for chats (`archToggleHTML`, `render.js:39`; `.fbox.arch` `flow.css:35-41`)
Dashed border, `--faint` text, "hidden unless Show archived is on, then drawn flat and faded". Reuse that look (colors from theme vars already). The toggle markup helper is chat-specific (`archToggleHTML(n, on, act)`); the same helper may serve the two new toggles.

### 3.2 `wfsHTML` / `projsHTML` (`workflows.js:69-85`)
Everything in the bar derives from `projList()` and `wfList()` (`:65-66`): sort `byNum` for projects, `byAge` for workflows, then `.filter(project === pid)`. Alt+1-9 (`:94-100`) and Alt+Shift+1-9 index into the same lists, and `keyHint` titles come from the index. These are the single seam for hiding and ordering. `openProj` (`:88`), `newWfDlg` (`:104`), and `dialogs.js:82` each re-sort independently.

### 3.3 Delete confirm (`wfdel`/`wfdelno`/`wfdelok`, `workflows.js:125-127`; `dialogs.js:65-67`)
Confirm is a flag on the open dialog (`UI.dlg.confirm`), and `dlgOk` returns early while `d.confirm || d.del` (`dialogs.js:131`) so Ctrl+Enter cannot submit the form under a confirm. An archive confirm needs the same guard or Ctrl+Enter saves the edit form under it. `dlgOk` posts `/agents/undefined/connect` for any kind it does not list (`dialogs.js:154`); any new dialog kind must be listed or guarded.

### 3.4 Selection fallback (`sse.js:41`)
`if no workflow has id UI.wf -> UI.wf = [...S.workflows].sort(byAge)[0]`. Latent bug today: it picks the oldest workflow across ALL projects, ignoring `floss.pwf` and the deleted workflow's project. After deleting a selected workflow the page jumps to whatever is globally oldest. Archive-aware fallback (spec rules) would be a second, different fallback unless they are unified.

### 3.5 Existing drag patterns
`drag.js`: chats slide via `slideChats`; the document-level `dragstart`/`dragover`/`drop`/`dragend` quartet keyed on a field of the shared `drag` object (`state.js:30`). `render.js:29` `paint()` returns early with `drag.paintLater` only for `drag.chat`; `:46` skips tasks for `drag.task`. `paint()` rebuilds `#wfs.innerHTML` on EVERY paint (`render.js:58`), which runs on each SSE item. A dragged tab would be destroyed mid-drag.

### 3.6 Route table (`server/http/router.js:9-13`)
First match wins; a handler returns `NEXT` to fall through. `server/workflows/routes.js:34` registers `POST /^\/api\/workflows\/([^/]+)$/` (edit) LAST. `POST /api/workflows/order` matches that regex with id `order`, so `edit` runs and answers 404 "No such workflow". Same for `POST /api/projects/order` vs `projects/routes.js:10` (`find` returns null for `order` -> `gone`). New order routes must precede the id routes in their arrays (or be exact strings placed earlier).

## 4. External APIs

None. HTML5 drag-and-drop (`draggable`, `dragstart`, `dragover`, `drop`, `dragend`) is already used on desktop in `drag.js`; the spec's mobile Safari note matches existing behavior (no touch drag anywhere).

## 5. Regression Surface

| Path | If new code breaks it |
|---|---|
| `projList` / `wfList` (`workflows.js:65-66`) | Tabs, Alt+1-9, Alt+Shift+1-9, `keyHint` titles all misorder or hide a live workflow |
| `openProj` + `floss.pwf` | Opening a project lands on an archived workflow or does nothing (no non-archived workflow) |
| `sse.js:41` fallback, snapshot path | Page stays on a hidden workflow, or loops `wfLook`/`applyIfNew` between two selection rules |
| `switchWf` + `applyIfNew`/`wfLook` | A "switch away" fired from `render` or every patch re-runs layout load and scroll keeping repeatedly |
| `paint()` -> `#wfs.innerHTML` | Drag source node is removed mid-drag; drop never fires, order unchanged |
| `defaultProject` (`projects.js:23`) | Workflows from API/MCP land in an archived project (hidden) or create stray projects |
| `deleteWorkflow` last-workflow auto-create (`workflows.js:45`) | Condition is "no workflows at all": with only archived workflows left, nothing is created and the page has only a hidden selection |
| `deleteProject` (`projects.js:62`) | Refuses when ANY workflow (archived included) belongs to it; user cannot see why if archived ones are hidden |
| `editProject` / `edit` | Unconditional assigns clear `archived`/`order` on a partial body |
| `dlgOk` | Ctrl+Enter submits the edit form under the archive confirm |
| `/api/workflows/:id` and `/api/projects/:id` regex routes | Order routes shadowed (404) |
| Goldens `test/golden/*`, fixtures | Stay unchanged only while `archived`/`order` are absent by default; writing `order: 0` on creation changes them |
| `tools/ui-check.mjs:78-84`, `test/unit/projects.test.mjs:111-134` | Assume "lowest project id" and "First workflow lands in proj-1"; semantics change to "lowest non-archived" / "by order" |
| `docs/app.md:23` | On-disk shape `{ id, name, dirs, layout, created, upload }` becomes wrong |

## 6. DRY Findings

- Sorting: five separate sort sites (`projList`, `wfList`, `openProj`, `newWfDlg` default, project `<select>` in `dialogs.js:82`) plus server `defaultProject` (`projects.js:23-26`, by id). Build one comparator per kind (ordered first by `order`, then the old rule) and one visible-list helper; do not add a sixth copy. Do NOT change `byAge` (`agents.js:6`): it is the agents' sort used across the app.
- Selection fallback: `sse.js:41`, `openProj`, and the new archive rules are three selection rules. Unify rather than add a third.
- Confirm flow: copy the `confirm` flag pattern (`wfdel*`, `projdel*`), do not invent a modal.
- Toggle markup: `archToggleHTML` (`render.js:39`) already renders "Show archived · N".
- Atomic write and dirty set: reuse `save`/`saveProject`; the order route calls them per id with ONE emit, not N.
- Counting working agents: `wfsHTML:81` already has `Object.values(S.agents).some(a => a.wf === w.id && a.status === 'working')`; the warning count should use the same predicate.

## 7. Design constraints for the spec (MUST handle)

F1. A non-archived project whose workflows are ALL archived is unreachable: its chip opens Edit project (spec line 41), the workflows row's Show archived toggle exists only for the CURRENT project, and `proj` does nothing without a visible workflow. The user cannot reach those workflows to unarchive them (and `deleteProject` refuses while they exist). The spec must give a path: the Edit project dialog listing its archived workflows with Unarchive, or opening the project with the toggle forced on.
F2. Register the order routes before `/api/workflows/:id` and `/api/projects/:id` (`workflows/routes.js:34`, `projects/routes.js:10`), or they 404 as "No such workflow/project". Decide the `ids` validation: duplicates, unknown ids, ids from another project, `ids` not an array, all return 400.
F3. State what runs on `{t:'snapshot'}` (page load, reconnect, `floss.wf` already pointing at an archived workflow) and on `{t:'workflows'}`/`{t:'projects'}`: the spec lists only the patches. Boot with a remembered archived selection and the toggle off must switch away too. Run the rule after `setS`/patch and before `applyIfNew`/`wfLook`, and decide it is the same code path as `sse.js:41`.
F4. Define the interplay of "switch away" with deliberate opening: a user with Show archived ON opens an archived workflow; toggling it OFF while selected switches away (spec rule 43 implies this); say so. Clicking a tab always shows tabs that are visible, so the rule never fires on a user action except the toggle and remote changes.
F5. Specify the sort comparator once and where it applies: `projList`, `wfList`, `openProj` (fallback "oldest by order"), `newWfDlg` default, the project `<select>` in the New workflow/Move dialogs, server `defaultProject`. State what the comparator does on equal `order` (a moved workflow carries its old `order`) and what Move to project does with `order` (clear it so it goes last, or renumber).
F6. Alt+1-9 and Alt+Shift+1-9 and their `keyHint` titles index `projList()`/`wfList()`: hidden archived tabs must be excluded and the order must follow `order`. Say whether Show archived on adds the archived tabs to the numbering.
F7. Add a `drag` field for tabs and a `paint()` guard (like `drag.chat`, `render.js:29`) that defers re-rendering `#wfs` while a tab is dragged, or the dragged node is destroyed on the next SSE item. Also say how the drop is persisted when it fails (400 for a stale list when another browser added a workflow meanwhile): the page must re-render from `S` and show the error.
F8. "Running agents" definition: use the existing `status === 'working'` test; the "open ask" clause is already covered (2.6). Decide whether `kind: 'builtin'` sub-agents (Bash/Task children, also `working`) are counted, since "2 agents" for one chat with a running sub-agent is misleading. Count for a project across all its workflows, archived included (`S.agents` by `a.wf`).
F9. Edit project dialog: the workflow count `n` (`dialogs.js:68`) and Delete (`!n`, `:77`) must count archived workflows, and the copy "Move or delete them" must tell the user the archived ones are there. Project chip's `n` (`workflows.js:72`) for "acts like empty" must count non-archived only.
F10. Archive confirm must set a dialog flag and be excluded in `dlgOk` (`dialogs.js:131`) like `confirm`; the `wfname` dialog posts `project` on every save, so archived-project options in the picker (spec line 45) must still round-trip.
F11. `defaultProject` is "lowest id" today (`projects.js:24`); the spec says "lowest non-archived project". Define "lowest" (by `order` to match the bar, or by id as the existing test `projects.test.mjs:111` and `ui-check.mjs:78` assume). Last-workflow auto-create (`workflows.js:45`) fires only when NO workflows exist; with archived leftovers none is created: decide if that is intended.
F12. `openProj` and the `proj` action must filter out archived workflows when reading `floss.pwf` and when picking `ws[0]`, and the "first non-archived project" fallback must pick the first non-archived project that HAS a non-archived workflow (spec line 38 does not say; `proj` silently does nothing for a project without one).
F13. Server: handle `archived` as a boolean (`'archived' in b`), delete the key when false (spec: "absent when not archived"), keep `editProject`'s unconditional assigns from clearing it, emit once and save per touched id on reorder; `order` must be integers 0..n-1 only from the order route.
F14. Premise fix: existing show-archived toggles are per workflow (`PER_WF`), so the new global keys are the exception; keep them out of `PER_WF` (do not rename to `showArch*`, which the regex would suffix per workflow).
F15. Docs: `docs/decisions.md` #30 (reverse the final sentence, new entry) and `docs/app.md:23` (file shape) and the Projects row.

## 8. File Touch Map

| File | Change | Flag |
|---|---|---|
| `server/workflows/routes.js` | `archived` in edit; order route registered BEFORE the `:id` regex | SHARED RESOURCE (route registry, order matters) |
| `server/workflows/workflows.js` | `deleteWorkflow` auto-create rule, `newWorkflow`/`defaultProject` call | |
| `server/projects/projects.js` | `editProject` archived; `defaultProject`; order function | |
| `server/projects/routes.js` | order route before `:id` regex | SHARED RESOURCE (route registry) |
| `server/store/state.js` | no change expected | |
| `web/js/workflows.js` | `projList`/`wfList`, toggles, drag, Unarchive button, `openProj`, `newWfDlg`, key hints | SHARED RESOURCE (other session has uncommitted edits) |
| `web/js/sse.js` | selection rule on snapshot and patches (`:41`) | SHARED RESOURCE (patch chain) |
| `web/js/state.js` | `drag` field for tabs | SHARED RESOURCE (state read by every module) |
| `web/js/render.js` | `paint()` guard for tab drag | |
| `web/js/dialogs.js` | Archive buttons, confirm, archived counts, `(archived)` in pickers, `dlgOk` guard | SHARED RESOURCE (dialog registry) |
| `web/js/drag.js` | tab drag handlers | |
| `web/js/main.js` | only if a new module is added (import order is listener order) | SHARED RESOURCE |
| `web/css/base.css` | `.wf.arch`/`.proj.arch` look, drop marker, toggles | SHARED RESOURCE |
| `test/unit/projects.test.mjs`, `test/unit/workflows.test.mjs`, `tools/ui-check.mjs` | "lowest project" assumptions; new cases | |
| `test/golden/*` | unchanged unless `order` written by default | SHARED RESOURCE (generated) |
| `docs/decisions.md`, `docs/app.md` | #30, new entry, `:23` shape, Projects row | |
