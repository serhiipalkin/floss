import fs from 'node:fs';
import { scan } from '../store/state.js';
import { visualPage } from '../visuals/visuals.js';
import { body, json, page } from '../http/util.js';
import { deleteTemplate, editTemplate, saveTemplate } from './templates.js';

const find = (id) => scan.templates.find((x) => x.id === id);

export const routes = [
  ['GET', /^\/templates\/([0-9a-f]{16})$/, ({ res, m }) => { const t = find(m[1]); page(res, t && fs.existsSync(t.file) ? visualPage(t) : null); }],
  ['POST', '/api/templates', async ({ req, res }) => json(res, 200, saveTemplate(await body(req)))],
  ['POST', /^\/api\/templates\/([0-9a-f]{16})$/, async ({ req, res, m }) => { const t = find(m[1]); return t ? json(res, 200, editTemplate(t, await body(req))) : json(res, 404, { error: 'That template is gone' }); }],
  ['DELETE', /^\/api\/templates\/([0-9a-f]{16})$/, ({ res, m }) => { const t = find(m[1]); return t ? json(res, 200, deleteTemplate(t)) : json(res, 404, { error: 'That template is gone' }); }],
];
