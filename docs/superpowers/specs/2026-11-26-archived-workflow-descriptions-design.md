# Archived workflow descriptions and the archived list

## Intent

Archived workflows pile up, and their names don't say what happened in them. Serhii wants each workflow to carry a description, written automatically when it is archived as a summary of what was going on, and a way to browse archived workflows (name, description, created, modified), sort them, and unarchive only the ones picked.

## Goals

- `description` on a workflow: a short text, editable by hand in Edit workflow.
- On archive, if the description is empty, the server writes a 2–3 sentence summary of the workflow's work into it.
- Already archived workflows with no description get one too (backfill).
- "Show archived" on the workflows row becomes a split button like Pin ▾: the main button keeps today's toggle; ▾ opens a menu with **All** (today's toggle: every archived tab shown dimmed) and **Select…**.
- **Select…** opens a dialog listing the current project's archived workflows: checkbox, name, description, created, modified. Sorting by name, created or modified, ascending or descending. "Unarchive selected" unarchives the checked ones.

## Non-goals

- The projects row's Show archived stays as it is.
- No MCP tools for descriptions or the list (decision 31: no archive tools in MCP).
- No re-summarizing a workflow that already has a description; no "regenerate" button.
- Descriptions are not shown on tabs.

## Anti-goals

- A description someone wrote by hand is never overwritten.
- Archiving never waits on the summary: the archive happens at once, the description lands later.
- Backfill must not fire a burst of model calls: one workflow at a time.
- A failed or missing `claude` binary must not break archiving or startup; the description just stays empty (logged once, no crash).

## Approach (picked: 1)

1. **Headless `claude -p` on a small model (picked).** The server builds a condensed transcript of the workflow (each agent's user prompts and final assistant replies, tool calls and output stripped, clipped to a size budget), sends it on stdin to the `claude` binary Floss already uses (`CLAUDE`, `DEFAULT_MODEL` from `server/config.js`, i.e. Haiku), and saves the text it prints. No new dependency.
2. Ask one of the workflow's own agents to summarize itself: rejected, agents are often stopped, it adds a turn to a real chat, and with several agents there is no obvious one.
3. No model, built from agent titles and first prompts: rejected, reads as a list of labels, not "what was going on".

## Design

### Server

- Workflow field `description` (string, absent when empty), clipped (builder's call on length, about 600 chars). Accepted by `POST /api/workflows/:id` like `name`; saved and broadcast as usual.
- New module (e.g. `server/workflows/summary.js`):
  - `transcript(w)`: from the workflow's agents (sub-agents and archived agents included), their user messages and final assistant texts in time order, labelled by agent, clipped to a budget (newest kept if over).
  - `summarize(w)`: spawns `claude -p --model <DEFAULT_MODEL>` (isolated as below, `childEnv()`), prompt asks for 2–3 plain sentences on what the workflow was about and where it got to, transcript on stdin, a timeout. Trims stdout; on success, sets `w.description` (only if still empty) and `summarized`, saves, emits `workflows`.
  - A single queue: one summary runs at a time; a workflow already queued or running is not queued again.
- `summarized: true` (stored, absent otherwise) marks a workflow as done: set when a summary is saved, and when the description is edited by hand (so a description cleared on purpose stays empty). A workflow with `summarized` is never queued. A failed run sets nothing, so it is retried on the next start.
- Queued when a workflow becomes archived with no description and no `summarized`: on its own (`archived` false→true in `POST /api/workflows/:id`), or when its project is archived (each of the project's workflows that qualifies). A workflow with no agent messages gets no call and no mark. A run for a workflow no longer archived (itself or its project) when it starts or ends is dropped.
- Backfill: after start-up restore, queue every qualifying workflow that is archived or in an archived project. After the first pass every one with something said in it is marked, so later starts make no calls; only failed ones are tried again.
- The spawn is isolated from Serhii's Claude Code setup (approved): `--setting-sources ''` (no hooks, no CLAUDE.md), no saved session (`--no-session-persistence` or equivalent), cwd a temp folder, no tools, no MCP.
- `modified`: computed, the time of the workflow's last agent message (falls back to `created`), sent with the workflow so the page can show and sort it. Builder decides whether it is stored or derived on the page from data it already has.
- Tests stub the binary via `CLAUDE_BIN` (a tiny script printing a fixed line), so no real model call runs in tests.

### Page

- Edit workflow: a Description textarea under Name.
- Workflows row: "Show archived · N" becomes `[Show archived · N][▾]`, same split shape and menu style as `pinMenuHTML` (`web/js/blocks/docs.js`). Menu items: All (checked while the toggle is on), Select…
- Select… dialog (in `web/js/dialogs.js` style): a table of the current project's archived workflows: checkbox, name, description (or "No description yet" while one is pending), created, modified (as dates). Column headers or a small control sort by name / created / modified, asc/desc, kept as `floss.archSort`. Default: modified, newest first. "Unarchive selected" (disabled until something is checked) unarchives them and closes the dialog; Cancel closes it. Sentence-case copy, theme colors only, works at 400px (the table may become stacked rows).

## Left to the builder

- Exact transcript budget, timeout and prompt wording.
- Whether `modified` is stored on the server or derived on the page.
- Whether unarchive-selected is one request per workflow or a batch endpoint (one per workflow, using the existing edit route, is fine).
- Docs: update `docs/app.md` (Projects row) and add a decision to `docs/decisions.md`.
