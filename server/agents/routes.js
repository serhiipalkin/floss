import fs from 'node:fs';
import path from 'node:path';
import { IMG_DIR, MODES } from '../config.js';
import { agents, owned } from '../store/state.js';
import { save } from '../store/persist.js';
import { touch } from '../store/items.js';
import { useTemplates } from '../templates/templates.js';
import { body, json } from '../http/util.js';
import { connect, createFork, createTop, moveAgent, openSession, pickModel, relay } from './actions.js';
import { deliver, imgType, permit, saveImages, sendNow, unqueue } from './delivery.js';
import { clip } from './labels.js';
import { askCli, interruptAgent, setMode, setModel, setRemote, stopAgent, stopTask } from './process.js';
import { TASK_RUN_HASH } from '../render/csp.js';
import { taskPage } from '../render/pages.js';

async function action({ res, m, req }) {
  const a = agents[decodeURIComponent(m[1])];
  if (!a) return json(res, 404, { error: 'No such agent' });
  const b = await body(req);
  if (m[2] === 'stop') { stopAgent(a); return json(res, 200, { ok: true }); }
  if (m[2] === 'interrupt') { interruptAgent(a); return json(res, 200, { ok: true }); }
  if (m[2] === 'permit') {
    const ans = b.answers && typeof b.answers === 'object' && !Array.isArray(b.answers) ? Object.fromEntries(Object.entries(b.answers).map(([k, v]) => [clip(String(k), 2000), clip(String(v), 4000)])) : undefined;
    permit(a, String(b.rid), !!b.allow, !!b.always, ans);
    return json(res, 200, { ok: true });
  }
  if (m[2] === 'rename') {
    const title = String(b.title || '').trim();
    if (!title) return json(res, 400, { error: 'Write a name first' });
    a.title = clip(title, 80); touch(a); save(a.wf);
    return json(res, 200, { ok: true });
  }
  if (m[2] === 'model') {
    const model = pickModel(b.model, null), effort = ['low', 'medium', 'high', 'xhigh', 'max'].includes(b.effort) ? b.effort : null;
    if (!model) return json(res, 400, { error: 'No such model' });
    if (a.kind === 'builtin') return json(res, 400, { error: `Started by ${a.owner}; its model is its parent's choice` });
    setModel(a, { model, effort });
    return json(res, 200, { ok: true });
  }
  if (m[2] === 'mode') {
    if (!MODES.includes(b.mode)) return json(res, 400, { error: 'No such permission mode' });
    if (a.kind === 'builtin') return json(res, 400, { error: `Started by ${a.owner}; it runs in its parent's mode` });
    try { await setMode(a, b.mode); } catch (e) { return json(res, 400, { error: e.message }); }
    return json(res, 200, { ok: true });
  }
  if (m[2] === 'rc') {
    if (a.kind === 'builtin') return json(res, 400, { error: `Started by ${a.owner}; connect its parent` });
    try { await setRemote(a, !!b.on); } catch (e) { return json(res, e.code || 400, { error: e.message }); }
    return json(res, 200, { ok: true, url: a.rc || null });
  }
  if (m[2] === 'move') return json(res, 200, moveAgent(a, b.wf));
  if (a.kind === 'builtin') return json(res, 400, { error: `Started by ${a.owner}; message it through its parent` });
  if (m[2] === 'send') {
    const text = String(b.text || '').trim(), imgs = saveImages(b.images), t = useTemplates(b.templates, a.wf);
    if (!text && !imgs.length) return json(res, 400, { error: 'Write a message or attach an image first' });
    return json(res, 200, deliver(a, t.text + text, { k: 'user', from: 'you', ...(imgs.length && { imgs }), ...(t.tpls.length && { shown: text, tpls: t.tpls }) }));
  }
  if (m[2] === 'unqueue') return json(res, 200, { msgs: unqueue(a) });
  if (m[2] === 'sendnow') return json(res, 200, sendNow(a, Number(b.i)));
  if (!String(b.text || b.task || '').trim()) return json(res, 400, { error: 'Write a message first' });
  if (m[2] === 'sub') return json(res, 200, { id: createFork(a, { task: String(b.task).trim(), model: b.model }).id });
  if (m[2] === 'connect') return json(res, 200, connect(a, b));
}

export const routes = [
  ['GET', /^\/images\/([0-9a-f]{32}\.(?:png|jpg|gif|webp))$/, ({ res, m }) => {
    const file = path.join(IMG_DIR, m[1]);
    if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': imgType(m[1]), 'cache-control': 'max-age=31536000, immutable' });
    fs.createReadStream(file).pipe(res);
  }],
  // Used by mcp/relay.js for list_agents: agents we own that can receive messages (stopped ones resume when messaged).
  ['GET', '/api/agents', ({ res, q }) => {
    const self = agents[q.get('self')];
    return json(res, 200, owned().filter((a) => !self || a.wf === self.wf).map((a) => ({ name: a.id, title: a.title, status: a.status, parent: a.parent })));
  }],
  ['POST', '/api/agents', async ({ req, res }) => {
    const b = await body(req);
    if (!String(b.task || '').trim()) return json(res, 400, { error: 'Write a task first' });
    return json(res, 200, { id: createTop({ task: String(b.task).trim(), model: b.model, wf: b.wf, images: b.images, tpls: b.templates }).id });
  }],
  ['POST', '/api/agents/resume', async ({ req, res }) => { const b = await body(req); return json(res, 200, { id: openSession({ wf: b.wf, sessionId: String(b.sessionId || '').trim() }).id }); }],
  ['POST', '/api/relay', async ({ req, res }) => json(res, 200, relay(await body(req)))],
  ['POST', /^\/api\/agents\/([^/]+)\/(send|sub|connect|stop|interrupt|rename|permit|model|mode|rc|move|unqueue|sendnow)$/, action],
  // A background task: its page for the floating panel, the end of its output (the CLI's get_task_output), and stopping it.
  ['GET', /^\/tasks\/([^/]+)\/([^/]+)$/, ({ res, m }) => {
    const [a, t] = taskOf(m);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; connect-src 'self'; script-src '${TASK_RUN_HASH}'` });
    res.end(taskPage(a, t));
  }],
  ['GET', /^\/api\/agents\/([^/]+)\/tasks\/([^/]+)\/output$/, async ({ res, m }) => {
    const [a, t] = taskOf(m), r = await askCli(a, { subtype: 'get_task_output', task_id: t.id });
    return json(res, 200, { output: r.output || '', truncated: !!r.truncated, running: (a.bg || []).some((x) => x.id === t.id) });
  }],
  ['POST', /^\/api\/agents\/([^/]+)\/tasks\/([^/]+)\/stop$/, async ({ res, m }) => { const [a, t] = taskOf(m); await stopTask(a, t.id); return json(res, 200, { ok: true }); }],
];
// The agent and task a /tasks/<agent>/<task> address names; a task that has ended keeps its id, so it can still be read.
function taskOf(m) {
  const a = agents[decodeURIComponent(m[1])], id = decodeURIComponent(m[2]);
  if (!a) throw Object.assign(new Error('No such agent'), { code: 404 });
  if (!/^[\w-]{1,64}$/.test(id)) throw Object.assign(new Error('No such task'), { code: 404 });
  return [a, (a.bg || []).find((t) => t.id === id) || { id, desc: 'Background task' }];
}
