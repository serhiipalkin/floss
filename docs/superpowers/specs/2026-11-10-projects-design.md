# Projects: shared folders and layout for a project's workflows

## Intent

Each bug or feature is a workflow, and every new workflow starts from scratch: the owner re-adds the same folders and re-arranges the same layout (column count, block positions). A **project** holds what workflows of the same codebase share, so a new workflow starts from it.

## Goals

- A project has a name, a folder list and a saved layout (the template).
- Every workflow belongs to exactly one project. Creating a workflow copies the project's folders and layout into it.
- "Save as template" is explicit, as in IDE layouts (WebStorm "Save Layout"): the owner tweaks a workflow's layout, then saves it to the project. A matching "Reset to project layout" returns a workflow to the template.
- Top bar gets two rows: projects on top; below, only the selected project's workflows plus "New workflow" (creates in the selected project). Selecting a project opens the workflow last open in it (builder's call: remember per project).
- Existing workflows migrate: each becomes its own project with that one workflow; its current layout becomes the project's template. Nothing looks different after the upgrade.

## Non-goals

- No live link: later edits to a project's folders or layout do not change existing workflows. (A "sync from project" action is a possible later request, not now.)
- No mobile or per-device-class templates. Mobile is a future consideration only.
- No other project settings (model, prompts, agents) until asked.

## Anti-goals

- Editing a workflow's layout must never silently change the project or its siblings.
- The migration must not change any workflow's look, folders or agents.

## Decided by the owner

- Copy at creation, not link (folders and layout alike).
- Saving the template is an explicit action.
- Project row on top, that project's workflows below it.
- Current workflows migrate as separate projects.

## Facts about the current code (from `docs/app.md`)

- Folders are `dirs` in `workflows/<wf-id>.json` on the server.
- Layout lives in the browser's localStorage per workflow (`floss.lay@<wf>`, `floss.lc@<wf>`, `floss.lr@<wf>`, and the `.p` variants per phase view; folds, heights and column widths are `<key>@<wf>` too). A new workflow today starts from the shared un-suffixed keys.
- The server cannot read localStorage, so the template must be uploaded by the page.

## Builder's calls (mine, for the owner to check)

- **Storage:** `projects/<project-id>.json` next to `workflows/`, `{ id, name, dirs, layout }`, where `layout` is a map of the layout keys (without the `@<wf>` suffix) to their saved values. A workflow file gains `project: <project-id>`. `index.json` gains a project counter.
- **What the template contains:** blocks, rows, columns, column widths, folded blocks and heights, for every phase view. It does not contain per-workflow content state: opened folders in Files, sorts, show-archived toggles, graph repo, chat columns.
- **Migration:** server side, on start, creates a project per workflow without one, with its `dirs` and name. Layout is page-assisted: on first load, a project with no `layout` gets one posted by the page from the keys of its single workflow. Until then a new workflow falls back to today's shared layout.
- **Project editing:** the project dialog (name, folders, "Save layout from this workflow", delete). Delete is allowed only for a project with no workflows. A workflow keeps its own editable folders, copied from the project at creation.
- **API:** `POST /api/projects {name, dirs}`, `POST /api/projects/:id {name, dirs, layout}`, `DELETE /api/projects/:id`; `POST /api/workflows` takes `project`; the snapshot and SSE patches carry projects.

- **Applying the template:** done by the page, lazily on first open of a workflow in a browser that has no `@<wf>` layout keys. That covers new workflows, workflows made through the API or MCP (they join the selected project, else the first), and a second browser. It replaces today's shared-layout fallback. Once a project has a template, the old shared keys are unused.
- **Migration upload:** the first page to post a project's layout wins; later posts are ignored until the owner uses "Save layout from this workflow". A project with no layout keeps falling back to the shared layout and is retried on each load.
- **Template key rule:** every layout key with an `@<wf>` suffix (blocks, rows, columns, widths, folds, heights, all phase views) except the exclusions listed above; the builder derives the list from the code.
- **Archived workflows** count as members (so a project with only archived workflows can't be deleted and stays in the top row). On load, the selected project is the one last selected, else the selected workflow's. Opening a workflow of another project (deep link, agent) switches the selected project.
- **Check for the builder:** anything else that depends on the single workflow list (connect dialog, `list_agents`, SSE patches) must keep working; the client filters the workflow row by the selected project.

## Amendments from the pre-flight audits (my calls; they replace conflicting lines above)

Audits: `docs/superpowers/archaeology/`, `expert/`, `library-audit/` (all `2026-11-10-…projects-design.md`).

- **Name:** "template" already means Visual templates in the code and UI. Layouts are called "project layout" in code (`projLayout`) and copy; buttons say "Save layout to project" and "Reset to project layout".
- **Archived workflows do not exist** (only chats can be archived). That rule is dropped.
- **No "selected project" on the server.** A workflow created without `project` (API, or the auto-created "First workflow") joins the project with the lowest id; with no project, one is created named like the workflow. The page's selected project is always the project of the selected workflow, so no separate selection state.
- **Empty projects** exist (a project keeps its layout after its last workflow is deleted or moved out). Clicking one opens its Edit project dialog, which has "New workflow" and "Delete project". Delete project is allowed only when empty.
- **Project layout contents:** per view (0–5) `lay`, `lc`, `lr`, `cc`, plus `lw`, `coll`, `fbh`. Block ids bound to one workflow are removed from it: `c:*`, `f:*`, `graph~*`, `find~*`, also from `coll` and `fbh`. `cColl` and `chatH` stay out.
- **Applying:** gate is "view 0 `lay@<wf>` is null and the project has a layout". It runs in `switchWf` before `wfLook()`, and on a snapshot before `fileSections()`, then re-runs `viewLoad` and `wfLook`. Keys are written with a quota-aware write; on failure the keys written so far are removed and the old fallback layout shows.
- **Wire:** `POST /api/projects/:id` takes any subset of `{name, dirs, layout}`. The migration upload sends `{layout, ifEmpty: true}`; the server honors it only for a project the migration created (flag `upload: true`, cleared by any layout save), so projects made later never get a layout as a side effect of arranging blocks; "Save layout to project" sends `{layout}` and always overwrites. The migration upload sends only a workflow's own `@<wf>` keys, and only when its view-0 `lay@<wf>` exists.
- **Folders:** migration copies `dirs` raw (no folder check). Creating a workflow from a project drops project folders that no longer exist.
- **Reset to project layout** has no confirmation (my call).

## Move to project (my call, owner didn't object)

The workflow's Edit dialog gets "Move to project" (`POST /api/workflows/:id {project}`). It changes only the workflow's project; its own folders and layout stay. Without it the migrated one-workflow projects could never be consolidated.

## Left to the builder

Visual design of the two-row bar, dialog copy (sentence case), tests and golden updates per the project's verify rules in `CLAUDE.md`, and documenting the feature in `docs/app.md` and `docs/decisions.md`.
