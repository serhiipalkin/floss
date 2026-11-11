# Archive and reorder tabs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Workflows and projects can be archived (hidden from the top bar, shown again with "Show archived", unarchived) and their tabs reordered by drag, with the order kept on the server.

**Architecture:** Two new optional fields on workflows and projects, `archived` and `order`, set through the existing edit routes plus two order routes. The page keeps the decisions it has to make (sorting, which tabs show, where to go after an archive, how to slot hidden tabs back into a dragged row, how many agents are running) in one pure module, `web/js/tabs.js`, tested in node. `web/js/workflows.js` and `web/js/dialogs.js` render with it and own the actions.

**Tech Stack:** Node built-ins, vanilla browser JS, `node:test`.

**Spec:** `docs/superpowers/specs/2026-11-11-archive-and-reorder-tabs-design.md`

## Global Constraints

- Vanilla HTML, CSS, JS and Node built-ins only: no dependencies, no build step.
- Features never import `server/http/router.js`; shared state lives in `server/store/state.js` and changes only in place.
- Each module registers its own actions with `on()`; listeners stay in the module that owns them.
- All colors from CSS custom properties in `web/css/theme.css`, light and dark both.
- Copy is sentence case, plain and specific; buttons say what they do.
- Warning copy (workflow): "N agent(s) in this workflow are still running. They keep running after you archive it." Project: "… in this project …".
- Archiving never stops an agent and never deletes anything.
- Pre-flight audits (constraints below come from them): `docs/superpowers/archaeology/2026-11-11-2026-11-11-archive-and-reorder-tabs-design.md`, `docs/superpowers/expert/2026-11-11-2026-11-11-archive-and-reorder-tabs-design.md`, `docs/superpowers/library-audit/2026-11-11-2026-11-11-archive-and-reorder-tabs-design.md`.
- One comparator per row, from `web/js/tabs.js`, used by every sort site (`projList`, `wfList`, dialogs' project pickers, `sse.js` fallback); Alt+1–9 / Alt+Shift+1–9 count the shown tabs.
- "Lowest project" for loose workflows means lowest id number among non-archived projects (existing tests and ui-check assume id).
- "Running" = agents of the workflow(s) with `status === 'working'` and `kind !== 'builtin'` (an open ask keeps status `working`; built-in sub-agents run inside their parent's turn).
- `floss.showWfArch` / `floss.showProjArch` stay out of the `PER_WF` list in `web/js/util.js`.
- No drag library or polyfill. Docs say reorder is "not supported on touch", not "doesn't work on mobile Safari".
- Verify: `npm test`, `npm run check:ui`, `npm run check` clean; second instance `FLOSS_PORT=3199 FLOSS_HOME=$(mktemp -d) npm start`, never port 3100; light, dark, ~400px.

## Review Focus

1. A reorder sent while archived tabs are hidden: hidden tabs must stay next to the tab they followed, not jump. (Task 2 `fullOrder` tests.)
2. Archiving the last visible workflow of the last visible project: the page must keep a selected workflow and not throw. (Task 2 `nextWf` returns null → stay; Task 3 handles null.)
3. Another browser archives the selected workflow: this page switches away once, without a loop against its own `floss.wf`. (Task 3 SSE step.)
4. A stale or partial order list (a workflow made or moved between drag start and drop): server answers 400 and the page reloads its order from the broadcast, not a half-applied order. (Task 1 test.)
5. Legacy data with no `order` and no `archived`: tabs show in today's order (projects by id number, workflows by `created`). (Task 2 `byOrder` test.)

---

### Task 1: Server — archived and order on workflows and projects

**Files:**
- Modify: `server/workflows/workflows.js` (`newWorkflow`), `server/workflows/routes.js` (`edit`, routes array)
- Modify: `server/projects/projects.js` (`defaultProject`, `newProject`, `editProject`, new `reorder`), `server/projects/routes.js`
- Test: `test/unit/archive-order.test.mjs` (new; same setup as `test/unit/projects.test.mjs`: `startServer`, `call`, `state`)

**Interfaces:**
- Produces: workflow and project objects may carry `archived: true` (key absent when not archived) and `order: number`.
- Produces: `POST /api/workflows/:id {archived: boolean}` and `POST /api/projects/:id {archived: boolean}` set or remove the flag; broadcast `{t:'workflows'}` / `{t:'projects'}` as edits do today.
- Produces: `POST /api/workflows/order {project, ids}` → 200 `{}`; `POST /api/projects/order {ids}` → 200 `{}`; 400 `{error: 'Send every id once'}` when `ids` is not exactly the set of that project's workflows (or of all projects). Registered **before** the `/:id` routes in each routes array.
- Produces: moving a workflow to another project (`project` in the edit body) puts it last in that project's order.
- Produces: `reorder(items: object[], ids: string[]) -> void` in `server/projects/projects.js`: throws `Error('Send every id once')` unless `ids` is a permutation of `items`' ids; sets `order` = index.

- [ ] **Step 1: Write the failing tests** in `test/unit/archive-order.test.mjs`:
  - `archiving a workflow sets the flag and unarchiving removes the key`: POST `{archived:true}` → body.archived === true; POST `{archived:false}` → `!('archived' in body)`; state reflects both.
  - `archiving a project sets the flag and keeps its workflows untouched`.
  - `a new workflow goes last in its project's order` / `a new project goes last`: after an order POST, a new item's `order` > every other's.
  - `workflow order rewrites order 0..n-1 for that project`: POST ids reversed → state order matches.
  - `a partial or foreign order list is 400 and changes nothing`: missing id, extra id from another project, duplicate id → 400 `Send every id once`; orders unchanged.
  - `a workflow made without a project skips archived projects`: archive the lowest project → new loose workflow lands in the next non-archived one; with all archived → in a new project.
  - `the order routes are not shadowed by the :id routes` (a 200, not 404 'No such workflow').
  - `a moved workflow goes last in its new project`.
  - `archived and order survive a restart` (restart the helper server on the same home, as `test/restore.test.mjs` does).
- [ ] **Step 2: Run** `node --test test/unit/archive-order.test.mjs` — expected FAIL (no `archived` / 404 on order routes).
- [ ] **Step 3: Implement.** `newWorkflow` and `newProject` set `order` to 1 + the max `order` among siblings (projects: all; workflows: same project), or 0. `edit` / `editProject`: `'archived' in b` → `b.archived ? (x.archived = true) : delete x.archived`. `defaultProject`: lowest id among non-archived, else `newProject`. Order routes call `reorder`, then `save` each workflow / `saveProject` each project, then emit.
- [ ] **Step 4: Run** `npm test` — expected PASS. If `test/golden/routes.json` changed, it is only because of new routes in a listing: `UPDATE_GOLDEN=1 npm test`, read the diff.
- [ ] **Step 5: Commit** `git add server test && git commit -m "Workflows and projects can be archived and ordered"`

### Task 2: Pure tab rules (`web/js/tabs.js`)

**Files:**
- Create: `web/js/tabs.js` (no DOM, no storage, no imports, like `web/js/notify-pending.js`)
- Test: `test/unit/tabs.test.mjs`

**Interfaces:**
- Produces:
  - `byOrder(fallback: (a,b)=>number) -> (a,b)=>number` — items with a numeric `order` first, ascending; the rest after, by `fallback`.
  - `shown(items: object[], showArch: boolean, keepId?: string) -> object[]` — drops `archived` items unless `showArch` or `id === keepId`.
  - `pickInProject(workflows, projectId, last: {[projectId]: wfId}, withArchived = false) -> string|null` — `last[projectId]` if it is in the project and (not archived or `withArchived`), else the first such by `byOrder(byAge)`.
  - `nextWf(workflows, projects, fromId: string, last: {[projectId]: wfId}) -> string|null` — the workflow to select after `fromId` (or its project) was archived: in its project, `last[project]` if not archived, else the first non-archived by `byOrder(byAge)`; if none (or the project is archived), the first non-archived project by `byOrder(byNum)` with a non-archived workflow, picked the same way; else `null`.
  - `fullOrder(allIds: string[], shownIds: string[], visible: Set<string>) -> string[]` — `allIds` in current order; hidden ids stick to the visible id before them (leading hidden ones stay first); returns the groups in `shownIds` order.
  - `running(agents: {[id]: agent}, wfIds: Set<string>) -> number` — agents in those workflows with `status === 'working'` and `kind !== 'builtin'`.
  - `becameArchived(prev: object|undefined, next: object|undefined) -> boolean` — true only when `prev` was not archived and `next` is.

- [ ] **Step 1: Write the failing tests**, including:
  - `byOrder`: `[{id:'b',order:1},{id:'c'},{id:'a',order:0}]` → `a,b,c`; all missing → fallback order.
  - `fullOrder(['a','x','b','y','c'], ['c','a','b'], new Set(['a','b','c']))` → `['c','a','x','b','y']`; leading hidden: `(['x','a','b'], ['b','a'], {a,b})` → `['x','b','a']`.
  - `nextWf`: prefers `last[p]`; skips archived `last`; crosses to the next project; returns `null` when everything is archived.
  - `running`: a `working` top agent counts, an idle `waiting` one doesn't, a `builtin` sub-agent doesn't, an agent in another workflow doesn't.
  - `pickInProject`: skips an archived `last` unless `withArchived`; returns `null` for a project with only archived workflows unless `withArchived`.
  - `becameArchived`: false for undefined→archived (snapshot), false for archived→archived, true for plain→archived.
- [ ] **Step 2: Run** `node --test test/unit/tabs.test.mjs` — FAIL (module missing).
- [ ] **Step 3: Implement** `web/js/tabs.js`. Move `byNum` here from `web/js/workflows.js` (re-export from there or update its importers) so both sorts live together.
- [ ] **Step 4: Run** `npm test` — PASS.
- [ ] **Step 5: Commit** `git add web/js/tabs.js web/js/workflows.js test/unit/tabs.test.mjs && git commit -m "Tab rules: order, archived, next selection, running count"`

### Task 3: Archive in the page — dialogs, top bar, Show archived, selection

**Files:**
- Modify: `web/js/workflows.js` (`projsHTML`, `wfsHTML`, new actions), `web/js/dialogs.js` (Edit workflow, Edit project, confirm views, project pickers), `web/js/sse.js` (switch away on a broadcast), `web/css/` file that styles `.proj` / `.wf` (archived look, using existing archived styles/vars)
- Modify: `tools/ui-check.mjs` (add `showwfarch`, `showprojarch` to `SAFE`)
- Note: `web/js/workflows.js` and `web/js/dialogs.js` have uncommitted edits from another session (Alt+1–9 shortcuts, `projList`/`wfList`/`openProj`). Do not start this task until those are committed; build on them.

**Interfaces:**
- Consumes: Task 1 fields and routes; Task 2 `byOrder`, `shown`, `nextWf`, `running`.
- Produces: actions `wfarch`, `wfarchok`, `wfarchno`, `wfunarch`, `projarch`, `projarchok`, `projarchno`, `projunarch`, `showwfarch`, `showprojarch`; page settings `floss.showWfArch`, `floss.showProjArch` (`UI.showWfArch`, `UI.showProjArch`, page-wide, not in `PER_WF`).

- [ ] **Step 1: Top bar.** Projects sort `byOrder(byNum)`, workflows `byOrder(byAge)`; both filtered with `shown(…, UI.show*Arch, current id)`. Archived tabs get class `arch` (dimmed via the same rule other archived rows use). A project with no workflows at all keeps today's empty chip (opens Edit project). A project whose workflows are all archived opens its last archived workflow (`pickInProject(…, true)`), so its archived tabs can be reached and unarchived. `openProj` and the `floss.pwf` lookup use `pickInProject`. `projList` / `wfList` (the Alt+N lists) return the shown, sorted tabs. "Show archived · N" / "Hide archived" (reuse `archToggle`-style markup from `web/js/blocks/flow.js:28-30`) at the end of each row, only when N > 0. The selected archived tab gets "Unarchive" beside Edit.
- [ ] **Step 2: Dialogs.** Edit workflow: "Archive workflow" / "Unarchive workflow" button left of the actions (next to Delete). Edit project: same, always available (not only when empty); its workflow count and the Delete gate count archived workflows too ("3 workflows, 1 archived"). If `running(...) > 0`, archive opens a confirm view (pattern of `wfname` + `confirm`) with the Global Constraints copy and buttons "Keep it" / "Archive workflow" (or "Archive project"); otherwise it archives straight away. `dlgOk` (Ctrl+Enter) does nothing while an archive confirm is open, as for `d.confirm`. Project pickers (New workflow, Move to project) list archived projects as "Name (archived)".
- [ ] **Step 3: Selection.** One function in `web/js/workflows.js`, `leaveArchived(prevWfs, prevProjs)`, called from `sse.js` on `workflows`/`projects` patches (keep the previous arrays before assigning): when `becameArchived` holds for the selected workflow (and `UI.showWfArch` is off) or for its project (and `UI.showProjArch` is off), `const id = nextWf(...); if (id) switchWf(id)`. Only the transition triggers it, so opening an archived tab on purpose, a snapshot, or a reload with an archived `floss.wf` keeps the selection (it stays shown as the selected tab). The deleted-workflow fallback at `sse.js:41` uses `nextWf`-style picking too (first non-archived by the shared comparator, else any). `null` leaves the selection as is.
- [ ] **Step 4: Verify.** `npm test`, `npm run check:ui`, `npm run check` clean. On a second instance (port 3199, temp home): archive a workflow with and without a working agent, Show archived on both rows, unarchive, archive a project, archive everything; light, dark, 400px.
- [ ] **Step 5: Commit** `git add web tools && git commit -m "Archive workflows and projects from their Edit dialogs; Show archived in the top bar"`

### Task 4: Drag to reorder tabs

**Files:**
- Modify: `web/js/workflows.js` (draggable tabs, drag listeners), CSS for the drop marker (theme vars only)

**Interfaces:**
- Consumes: Task 1 order routes; Task 2 `fullOrder`, `byOrder`.

- [ ] **Step 1: Implement.** `.proj` and `.wf` tab buttons get `draggable="true"` and no `data-ref`. Listeners live in `web/js/workflows.js` and act only when the drag started on a tab (a `drag.tab = {row, id}` field in the shared `drag` state); the `drag.js` listeners ignore it. `dragstart` calls `e.dataTransfer.setData('text/plain', id)` (Firefox needs it); `dragover` and `drop` on the row call `preventDefault()`. While `drag.tab` is set, `paint()` in `web/js/render.js` defers `#wfs` the way it does for `drag.chat` (`paintLater`), and `dragend` clears the marker and repaints. A drag only drops within its own row (`#projs` or `.wfrow`). The id list comes from page state (`S.projects` / `S.workflows`), hidden archived ids included, never from DOM nodes. On drop before/after the tab under the pointer (left/right half), compute the shown order, then `fullOrder(allIdsInCurrentOrder, shownOrder, visibleSet)` and POST it (`/api/projects/order {ids}` or `/api/workflows/order {project, ids}`). On 400 there is no toast and no local order kept: the page repaints from `S`, which the next broadcast keeps true. Supported: Chromium, Safari, Firefox 147+ (older Firefox may not start a drag from inside a button; accepted). Tapping a tab at 400px still switches it. A click after a drag must not switch tabs.
- [ ] **Step 2: Verify** on the 3199 instance: reorder projects and workflows with Show archived off and on; reload; order holds and hidden archived tabs keep their place when shown again.
- [ ] **Step 3: Commit** `git add web && git commit -m "Drag project and workflow tabs to reorder them"`

### Task 5: Docs

**Files:**
- Modify: `docs/decisions.md` (#30, new entry), `docs/app.md` (Projects row)

- [ ] **Step 1:** In #30 replace "Workflows have no archive, so a project never hides one." with the archive rule; add a new numbered decision for archive and reorder (Serhii's ask, 2026-11-11; the calls marked "Claude's call" in the spec). Update the Projects row in `docs/app.md` with archive, Show archived, order and the order routes.
- [ ] **Step 2: Run** `npm run check` — clean.
- [ ] **Step 3: Commit** `git add docs && git commit -m "Docs: archive and reorder workflows and projects"`
