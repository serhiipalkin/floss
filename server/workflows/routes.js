import { agents, projects, workflows } from '../store/state.js';
import { emit } from '../http/sse.js';
import { save } from '../store/persist.js';
import { clip } from '../agents/labels.js';
import { body, json } from '../http/util.js';
import { checkArchived, cleanDirs, lastOrder, reorder, setArchived } from '../projects/projects.js';
import { cleanDesc, queueSummary } from './summary.js';
import { deleteWorkflow, newWorkflow, okHue, pickFolders } from './workflows.js';

// Edit: any of name, description (setting it marks the workflow summarized), dirs, hue, archived (archiving queues its summary), project (a move: the workflow keeps its own folders and goes last in the new project), openChats (the page's open chat columns), phase (the phase it shows).
async function edit({ req, res, m }) {
  const w = workflows[decodeURIComponent(m[1])], b = await body(req), name = String(b.name || '').trim();
  if (!w) return json(res, 404, { error: 'No such workflow' });
  if ('name' in b && !name) return json(res, 400, { error: 'Write a name first' });
  checkArchived(b);
  if ('description' in b && typeof b.description !== 'string') return json(res, 400, { error: 'description is text' });
  const dirs = 'dirs' in b ? cleanDirs(b.dirs) : w.dirs;
  if ('project' in b && !Object.hasOwn(projects, b.project)) return json(res, 400, { error: 'No such project' });
  if (name) w.name = clip(name, 60);
  w.dirs = dirs;
  if ('description' in b) {
    const desc = cleanDesc(b.description);
    if (desc !== (w.description || '')) { if (desc) w.description = desc; else delete w.description; w.summarized = true; }
  }
  if ('project' in b && b.project !== w.project) { w.order = lastOrder(Object.values(workflows).filter((x) => x.project === b.project)); w.project = b.project; }
  const archiving = b.archived === true && !w.archived;
  if ('archived' in b) setArchived(w, b.archived);
  if (Array.isArray(b.openChats)) w.openChats = b.openChats.filter((id) => agents[id] && agents[id].wf === w.id).slice(0, 3);
  if (Number.isInteger(b.phase) && b.phase >= 0) w.phase = b.phase;
  if (okHue(b.hue)) w.hue = b.hue;
  emit({ t: 'workflows', workflows: Object.values(workflows) });
  save(w.id);
  if (archiving) queueSummary(w.id);
  return json(res, 200, w);
}
// Every workflow of one project, in the order of ids.
async function order({ req, res }) {
  const b = await body(req);
  if (!Object.hasOwn(projects, b.project)) return json(res, 400, { error: 'No such project' });
  const mine = Object.values(workflows).filter((w) => w.project === b.project);
  reorder(mine, b.ids);
  emit({ t: 'workflows', workflows: Object.values(workflows) });
  for (const w of mine) save(w.id);
  return json(res, 200, {});
}

export const routes = [
  ['POST', '/api/pick-folders', async ({ res }) => json(res, 200, { dirs: await pickFolders() })],
  ['POST', '/api/workflows', async ({ req, res }) => { const b = await body(req); return json(res, 200, newWorkflow(b.name, b.dirs, b.hue, b.project)); }],
  // Before the :id routes, which would take "order" for an id.
  ['POST', '/api/workflows/order', order],
  ['DELETE', /^\/api\/workflows\/([^/]+)$/, ({ res, m }) => {
    const w = workflows[decodeURIComponent(m[1])];
    return w ? json(res, 200, deleteWorkflow(w)) : json(res, 404, { error: 'No such workflow' });
  }],
  ['POST', /^\/api\/workflows\/([^/]+)$/, edit],
];
