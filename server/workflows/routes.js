import { agents, projects, workflows } from '../store/state.js';
import { emit } from '../http/sse.js';
import { save } from '../store/persist.js';
import { clip } from '../agents/labels.js';
import { body, json } from '../http/util.js';
import { cleanDirs } from '../projects/projects.js';
import { deleteWorkflow, newWorkflow, okHue, pickFolders } from './workflows.js';

// Edit: any of name, dirs, hue, project (a move: the workflow keeps its own folders), openChats (the page's open chat columns), phase (the phase it shows).
async function edit({ req, res, m }) {
  const w = workflows[decodeURIComponent(m[1])], b = await body(req), name = String(b.name || '').trim();
  if (!w) return json(res, 404, { error: 'No such workflow' });
  if ('name' in b && !name) return json(res, 400, { error: 'Write a name first' });
  const dirs = 'dirs' in b ? cleanDirs(b.dirs) : w.dirs;
  if ('project' in b && !Object.hasOwn(projects, b.project)) return json(res, 400, { error: 'No such project' });
  if (name) w.name = clip(name, 60);
  w.dirs = dirs;
  if ('project' in b) w.project = b.project;
  if (Array.isArray(b.openChats)) w.openChats = b.openChats.filter((id) => agents[id] && agents[id].wf === w.id).slice(0, 3);
  if (Number.isInteger(b.phase) && b.phase >= 0) w.phase = b.phase;
  if (okHue(b.hue)) w.hue = b.hue;
  emit({ t: 'workflows', workflows: Object.values(workflows) });
  save(w.id);
  return json(res, 200, w);
}

export const routes = [
  ['POST', '/api/pick-folders', async ({ res }) => json(res, 200, { dirs: await pickFolders() })],
  ['POST', '/api/workflows', async ({ req, res }) => { const b = await body(req); return json(res, 200, newWorkflow(b.name, b.dirs, b.hue, b.project)); }],
  ['DELETE', /^\/api\/workflows\/([^/]+)$/, ({ res, m }) => {
    const w = workflows[decodeURIComponent(m[1])];
    return w ? json(res, 200, deleteWorkflow(w)) : json(res, 404, { error: 'No such workflow' });
  }],
  ['POST', /^\/api\/workflows\/([^/]+)$/, edit],
];
