import { projects } from '../store/state.js';
import { body, json } from '../http/util.js';
import { deleteProject, editProject, newProject, orderProjects } from './projects.js';

const find = (m) => { const id = decodeURIComponent(m[1]); return Object.hasOwn(projects, id) ? projects[id] : null; };
const gone = (res) => json(res, 404, { error: 'No such project' });

export const routes = [
  ['POST', '/api/projects', async ({ req, res }) => { const b = await body(req); return json(res, 200, newProject(b.name, b.dirs)); }],
  // Before the :id route, which would take "order" for an id.
  ['POST', '/api/projects/order', async ({ req, res }) => { const b = await body(req); orderProjects(b.ids); return json(res, 200, {}); }],
  ['POST', /^\/api\/projects\/([^/]+)$/, async ({ req, res, m }) => { const p = find(m), b = await body(req); return p ? json(res, 200, editProject(p, b)) : gone(res); }],
  ['DELETE', /^\/api\/projects\/([^/]+)$/, ({ res, m }) => { const p = find(m); if (!p) return gone(res); deleteProject(p); return json(res, 200, {}); }],
];
