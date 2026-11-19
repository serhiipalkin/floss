import { body, json, jsonOnly } from '../http/util.js';
import { findTask, listTasks, openInGhostty, runPub, runTask, runs, saveTasks, stopTask, withInputs } from './tasks.js';

export const routes = [
  ['GET', '/api/tasks', ({ res, q }) => json(res, 200, { roots: listTasks(q.get('wf')) })],
  ['POST', /^\/api\/tasks\//, jsonOnly],
  ['POST', '/api/tasks/run', async ({ req, res }) => {
    const b = await body(req);
    withInputs(findTask(b.wf, b.root, b.label), b.values);
    runTask(b.wf, b.root, b.label, new Set(), b.values).catch(() => {});
    return json(res, 200, runPub(runs[`${b.root}\n${b.label}`]));
  }],
  ['POST', '/api/tasks/ghostty', async ({ req, res }) => { const b = await body(req); await openInGhostty(b.wf, b.root, b.label, b.values); return json(res, 200, { ok: true }); }],
  ['POST', '/api/tasks/save', async ({ req, res }) => { const b = await body(req); saveTasks(b.wf, b.root, b); return json(res, 200, { roots: listTasks(b.wf) }); }],
  ['POST', '/api/tasks/stop', async ({ req, res }) => { const b = await body(req); stopTask(`${b.root}\n${b.label}`); return json(res, 200, { ok: true }); }],
];
