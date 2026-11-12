// The top bar's tab rules as plain data: order, archived, where to go after an archive, how many agents run.
// No imports, no DOM, no storage, so it runs in node tests.
export const byNum = (x, y) => x.id.slice(x.id.lastIndexOf('-') + 1) - y.id.slice(y.id.lastIndexOf('-') + 1);
export const byCreated = (x, y) => x.created - y.created;
// Items with an order first (dragged or made since order existed), ascending; the rest after, by fallback, which also breaks ties.
export const byOrder = (fallback) => (x, y) => {
  const a = Number.isFinite(x.order), b = Number.isFinite(y.order);
  if (a !== b) return a ? -1 : 1;
  return (a && x.order - y.order) || fallback(x, y);
};
export const byProjOrder = byOrder(byNum), byWfOrder = byOrder(byCreated);
// Workflows as the top bar shows them: by project in tab order, then by workflow tab order within each.
export const inTabOrder = (workflows, projects) => [...projects].sort(byProjOrder).flatMap((p) => workflows.filter((w) => w.project === p.id).sort(byWfOrder));
// The selected one stays shown even when archived, so the page always shows the tab it is on.
export const shown = (items, showArch, keepId) => items.filter((x) => !x.archived || showArch || x.id === keepId);

// The workflow to open in a project: the last one opened there, else its first; archived ones only when asked.
export function pickInProject(workflows, projectId, last, withArchived = false) {
  const ws = workflows.filter((w) => w.project === projectId && (withArchived || !w.archived)).sort(byWfOrder);
  return (ws.some((w) => w.id === last[projectId]) ? last[projectId] : ws[0] && ws[0].id) || null;
}
// After fromId (or its project) was archived: another workflow of its project, else of the first project with one; null when
// every workflow is hidden, and the page then stays where it is.
export function nextWf(workflows, projects, fromId, last) {
  const from = workflows.find((w) => w.id === fromId), home = from && projects.find((p) => p.id === from.project);
  const order = [...(home && !home.archived ? [home] : []), ...projects.filter((p) => p !== home && !p.archived).sort(byProjOrder)];
  for (const p of order) { const id = pickInProject(workflows, p.id, last); if (id && id !== fromId) return id; }
  return null;
}
// The whole row's ids after a drag that saw only the visible ones: each hidden id stays behind the visible id it followed.
export function fullOrder(allIds, shownIds, visible) {
  const lead = [], after = new Map();
  let cur = null;
  for (const id of allIds) {
    if (visible.has(id)) { cur = id; after.set(id, []); } else (cur ? after.get(cur) : lead).push(id);
  }
  return [...lead, ...shownIds.flatMap((id) => [id, ...(after.get(id) || [])])];
}
// Agents of these workflows in a turn (an open question or permission prompt keeps an agent working). Built-in sub-agents run
// inside their parent's turn, so they don't count on their own.
export const running = (agents, wfIds) => Object.values(agents).filter((a) => wfIds.has(a.wf) && a.status === 'working' && a.kind !== 'builtin').length;
// Only the change itself: an item seen first as archived, or archived all along, was opened that way on purpose.
export const becameArchived = (prev, next) => !!(prev && next && !prev.archived && next.archived);
