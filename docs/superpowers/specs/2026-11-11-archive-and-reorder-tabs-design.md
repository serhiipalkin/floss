# Archive workflows and projects, reorder their tabs

## Why

The top bar fills up with finished workflows. Serhii wants to put them away without deleting them, get them back when needed, and put the remaining tabs in the order that suits him. Today `docs/decisions.md` #30 says "Workflows have no archive, so a project never hides one"; this design reverses that line.

## Goals

1. **Archive a workflow.** It leaves its project's workflow row. Nothing is deleted: agents, chats, layout and files stay.
2. **Archive a project** (Serhii: "add it if it's not a big deal"). It leaves the project row; its workflows go with it, keeping their own archived flags.
3. **Show archived.** A "Show archived · N" toggle at the end of the workflows row, shown only when the current project has archived workflows. A matching toggle at the end of the projects row, shown only when there are archived projects. With it on, archived tabs show in the row, marked as archived (dimmed, like other archived items in Floss), and can be opened and unarchived.
4. **Running agents warning.** Archiving a workflow whose agents are working (status `working`, which also covers an open question or permission prompt; idle `waiting` agents and built-in sub-agents don't count) asks for confirmation first and says how many: "2 agents in this workflow are still running. They keep running after you archive it." The same goes for a project, counting across all its workflows, archived ones included. Archiving never stops agents. *(Claude's call: Serhii said "show warning"; keeping them running fits "nothing is deleted" and is reversible.)*
5. **Reorder tabs.** Drag a project tab within the project row and a workflow tab within its project's workflow row. The order is saved on the server, so every browser and a restart see it. Workflows reorder only within their project.

## Non-goals

- Stopping agents on archive. Delete workflow already does that.
- Moving a workflow to another project by dragging. "Move to project" in Edit workflow stays the only way.
- Hiding archived workflows' agents from notifications, Connect, Repos or anything outside the top bar. *(Claude's call: archiving is about the tab bar; those already scope to the selected workflow.)*
- MCP archive tools or MCP lists that hide archived workflows. *(Claude's call: YAGNI.)*
- Keyboard reordering beyond what native buttons give. *(Claude's call; can come later.)*

## Anti-goals

- Archiving that loses anything, or that can't be undone with one click.
- An empty page: the page always has a selected workflow.

## Behavior

### Where the buttons are

- **Edit workflow** dialog: "Archive workflow" (or "Unarchive workflow" when archived), next to Delete.
- **Edit project** dialog: "Archive project" / "Unarchive project".
- An archived tab shown via Show archived has an Unarchive button beside it when selected, the way Edit sits beside the selected tab today. *(Claude's call.)*

### Selection rules

- Archiving the selected workflow switches to the project's last-opened non-archived workflow (`floss.pwf`) or its oldest by order. If the project has none, the page goes to the first non-archived project in order, using the existing "proj" switch.
- Archiving the selected project does the same from the project level.
- If every workflow in every project would end up hidden, archiving still happens, but the selected workflow stays selected and its tab is shown as archived. (The page never empties.) *(Claude's call.)*
- A project whose workflows are all archived opens at one of them, so they can be reached and unarchived (Edit project lists no workflows). A project with no workflows at all keeps today's chip that opens Edit project. *(Claude's call.)*
- When Show archived is on and you open an archived workflow, it works normally.
- The rules run wherever the change is seen, not only in the click handler: when a `{t:'workflows'}` / `{t:'projects'}` broadcast (another browser, the API) archives the selected workflow or its project and Show archived is off for it, the page switches away the same way. *(Claude's call.)*
- Unarchiving a workflow inside an archived project leaves the project archived. An archived project shown via Show archived lists its workflows under the workflows row's own toggle. *(Claude's call.)*
- The New workflow project picker and "Move to project" list archived projects too, marked "(archived)". *(Claude's call.)*

### Show archived state

Page-only and shared across workflows, like other show-archived toggles: `floss.showWfArch` and `floss.showProjArch`. *(Claude's call; not per workflow, since it describes the top bar.)*

### Order

- Projects and workflows get an integer `order`. Tabs sort by `order` instead of id or `created`. When `order` is missing (existing data, a new item), the item sorts by its current rule, after any ordered items; a new workflow or project goes at the end.
- Dragging a tab drops it before or after the tab under the pointer. The page sends every id of that row, hidden archived ones included, each hidden one kept next to the tab it followed before the drag, so their places hold. The server accepts only a complete list (every workflow of that project, or every project) and returns 400 otherwise: `POST /api/workflows/order {project, ids}` or `POST /api/projects/order {ids}`. The server rewrites `order` for those ids (0..n-1), saves and broadcasts as on edit.
- Archived tabs keep their place in the order; they're dragged like the others when shown.
- Reordering is not supported on touch; tapping a tab at about 400px must still switch it. *(Claude's call.)*

### Data and API

- Workflow: `archived: true` (absent when not archived) and `order`, set through the existing `POST /api/workflows/:id` edit (`archived` boolean) and the new order route.
- Project: same fields, through `POST /api/projects/:id` (`editProject`) and the new order route.
- Both are persisted like the other fields (`save`, `saveProject`) and broadcast as `{t:'workflows'}` / `{t:'projects'}`.
- MCP and API callers that make workflows without a project (`defaultProject`) should not land in an archived project: pick the lowest non-archived project, else make a new one. *(Claude's call.)*

## Docs to update

- `docs/decisions.md` #30: replace "Workflows have no archive, so a project never hides one" with the new rule, and add a decision entry for archive and reorder.
- `docs/app.md` Projects row: archive, show archived, order.

## Constraints

Floss ground rules (`CLAUDE.md`): vanilla JS, no dependencies; features never import `server/http/router.js`; state changes in place in `server/store/state.js`; each module registers its own actions with `on()`; colors only from `web/css/theme.css`, both themes; sentence-case copy. Verify with `npm test`, `npm run check:ui`, `npm run check`, on a second instance (port 3199), light and dark, at about 400px.

## Left to the builder

Drag implementation details (drop markers, using existing `draggable` patterns from `web/js/layout.js`), exact confirm-dialog markup (reuse the Delete confirm pattern in `web/js/dialogs.js`), tests layout and golden updates.
