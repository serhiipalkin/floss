# Top navigation: show where you are

**Why.** Looking at the top bar, Serhii can't tell which project and workflow are open. Every workflow chip is filled with its own colour, the whole bar is tinted with the current workflow's colour, and the selections differ only by a slightly thicker border (workflow) or a faint white pill (project).

**Goal.** At a glance, the selected project and workflow are the two things that stand out. Also drop the "Floss" title, since the window title already says it.

**Non-goals.** Nothing in the bar changes how it behaves: clicking, dragging to reorder, Alt+1–9 / Alt+Shift+1–9, Edit, Unarchive, New project/workflow and Show archived all stay as they are. The phase bar and the bell are untouched.

**Approaches** (mockups: [top-nav-options.html](../../../.superpowers/brainstorm/67186-1795173728/content/top-nav-options.html))
- A. Breadcrumb with switchers (`Payeat / Docs and misc`, each part opens a menu). Clearest of the three, but switching takes an extra click.
- **B. Project tabs over a workflow strip. Picked.** Every switch stays one click away, and the colour moves to a dot.
- C. Labelled rows with a solid accent pill for each selection. Loud, and stays two crowded rows.

**Design (B).**
- Remove the `<h1>Floss</h1>` from `web/index.html`.
- Top bar: plain `--surface` background, no workflow tint. The usage meters and Settings/Theme stay on the right of the project row.
- Projects: flat tabs, muted text. The selected tab is `--fg`, semibold, with a 2px `--accent` underline. Its Edit/Unarchive buttons stay next to it.
- Workflows: a strip below with `--surface-2` background. Each workflow is plain muted text with its colour dot, or the "working" indicator when an agent is working, as today. The selected workflow is raised: `--surface` background, `--line-2` border, `--fg` semibold, with a 2px underline in its own hue.
- Archived tabs keep the dashed, faint look. Drag drop markers are unchanged.
- New project / New workflow / Show archived become ghost buttons.
- Narrow (≈400px): both rows wrap as they do today.
- CSS changes are in `web/css/base.css`. Markup changes are only the removed h1 and the button classes in `web/js/workflows.js`. Every colour comes from `theme.css` tokens and the existing `--wf-h` hue variables, so both themes work. The root `--wf-h` set in `render.js` is no longer used by the bar. Leave it unless nothing else reads it.

**Left to the builder.** Exact padding and font sizes, within the mockup's look.
