// Throwaway POC: a small multi-agent orchestrator on top of the real Claude Code CLI.
// Zero dependencies. Run: node server/main.js  ->  http://localhost:3100
//
// Every agent we own is its own `claude -p` process (stream-json in and out). Built-in sub-agents that
// Claude Code starts itself (Agent tool) are tracked from the parent's stream. All state lives here;
// the page gets a snapshot plus incremental patches over SSE. Workflow metadata and every agent's raw log are kept
// under ~/.lookout/<repo>/; on start the chats are rebuilt from the logs and agents come back stopped, resumed on demand.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { PORT, REPO, WEB, HOME, WF_DIR, LOG_DIR, IMG_DIR } from './config.js';
import { agents, procs, links, workflows, prefs, flags, scan, owned, loadPrefs } from './store/state.js';
import { clients, emit } from './http/sse.js';
import { save, flush } from './store/persist.js';
import { touch } from './store/items.js';
import { restore } from './store/restore.js';
import { connect, createFork, createTop, relay } from './agents/actions.js';
import { deliver, imgType, permit, saveImages } from './agents/delivery.js';
import { replayFx } from './agents/index.js';
import { clip } from './agents/labels.js';
import { asksEnd } from './agents/permissions.js';
import { fetchCommands, interruptAgent, stopAgent } from './agents/process.js';
import { onLine } from './agents/reducer.js';
import { deleteTemplate, editTemplate, saveTemplate, useTemplates } from './templates/templates.js';
import { fileView, findFiles, listDir } from './files/files.js';
import { initOutline } from './files/outline.js';
import { gitCommit, gitDiff, gitLog, gitTop, sha } from './git/git.js';
import { snapshot } from './http/snapshot.js';
import { body, json, serveStatic } from './http/util.js';
import { pollFiles } from './poll.js';
import { docPage, fileDiff } from './render/pages.js';
import { openInEditor, setEditor } from './settings.js';
import { findTask, listTasks, runPub, runTask, runs, saveTasks, stopTask, stopTasks } from './tasks/tasks.js';
import { visualPage } from './visuals/visuals.js';
import { cleanDirs, deleteWorkflow, newWorkflow, okHue, pickFolders, pickHue } from './workflows/workflows.js';





































const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const mi = url.pathname.match(/^\/images\/([0-9a-f]{32}\.(?:png|jpg|gif|webp))$/);
  const m = url.pathname.match(/^\/api\/agents\/([^/]+)\/(send|sub|connect|stop|interrupt|rename|permit)$/);
  const mw = url.pathname.match(/^\/api\/workflows\/([^/]+)$/);
  const mv = url.pathname.match(/^\/visuals\/([0-9a-f]{16})$/);
  const md = url.pathname.match(/^\/docs\/([0-9a-f]{16})$/);
  const mt = url.pathname.match(/^\/(api\/)?templates\/([0-9a-f]{16})$/), tpl = mt && scan.templates.find((x) => x.id === mt[2]);
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return fs.createReadStream(path.join(WEB, 'index.html')).on('error', () => res.end()).pipe(res);
    }
    if (req.method === 'GET' && /^\/(js|css)\//.test(url.pathname)) return serveStatic(url.pathname, res);
    if (req.method === 'GET' && mi) {
      const file = path.join(IMG_DIR, mi[1]);
      if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': imgType(mi[1]), 'cache-control': 'max-age=31536000, immutable' });
      return fs.createReadStream(file).pipe(res);
    }
    if (req.method === 'GET' && mv) {
      const v = scan.visuals.find((x) => x.id === mv[1]);
      if (!v || !fs.existsSync(v.file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
      return res.end(visualPage(v));
    }
    if (req.method === 'GET' && mt && !mt[1]) {
      if (!tpl || !fs.existsSync(tpl.file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
      return res.end(visualPage(tpl));
    }
    if (req.method === 'POST' && url.pathname === '/api/templates') return json(res, 200, saveTemplate(await body(req)));
    if (mt && mt[1] && (req.method === 'POST' || req.method === 'DELETE')) {
      if (!tpl) return json(res, 404, { error: 'That template is gone' });
      return json(res, 200, req.method === 'DELETE' ? deleteTemplate(tpl) : editTemplate(tpl, await body(req)));
    }
    if (req.method === 'GET' && md) {
      const d = scan.docs.find((x) => x.id === md[1]);
      if (!d || !fs.existsSync(d.file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src * data:" });
      return res.end(docPage(d));
    }
    if (req.method === 'GET' && url.pathname === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/git/log') return json(res, 200, await gitLog(gitTop(url.searchParams.get('repo')), Math.min(5000, +url.searchParams.get('n') || 300)));
    if (req.method === 'GET' && url.pathname === '/api/git/commit') return json(res, 200, await gitCommit(gitTop(url.searchParams.get('repo')), sha(url.searchParams.get('h'))));
    if (req.method === 'GET' && url.pathname === '/api/git/diff') return json(res, 200, { text: await gitDiff(gitTop(url.searchParams.get('repo')), sha(url.searchParams.get('h')), String(url.searchParams.get('path') || '')) });
    if (req.method === 'GET' && url.pathname === '/files/diff') return await fileDiff(res, url.searchParams.get('repo'), String(url.searchParams.get('path') || ''), url.searchParams.get('view') || 'split', url.searchParams.get('ctx') || '');
    if (req.method === 'GET' && url.pathname === '/files/view') return fileView(res, url.searchParams.get('root'), String(url.searchParams.get('path') || ''));
    if (req.method === 'GET' && url.pathname === '/api/fs/list') return json(res, 200, { entries: listDir(url.searchParams.get('wf'), url.searchParams.get('root'), String(url.searchParams.get('path') || '')) });
    if (req.method === 'GET' && url.pathname === '/api/fs/find') return json(res, 200, { roots: await findFiles(url.searchParams.get('wf')) });
    if (req.method === 'GET' && url.pathname === '/api/tasks') return json(res, 200, { roots: listTasks(url.searchParams.get('wf')) });
    // JSON only: a page on another site can't send that without asking first, so it can't start or stop a task.
    if (req.method === 'POST' && url.pathname.startsWith('/api/tasks/') && !/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Send JSON' });
    if (req.method === 'POST' && url.pathname === '/api/tasks/run') {
      const b = await body(req);
      findTask(b.wf, b.root, b.label);
      runTask(b.wf, b.root, b.label).catch(() => {});
      return json(res, 200, runPub(runs[`${b.root}\n${b.label}`]));
    }
    if (req.method === 'POST' && url.pathname === '/api/tasks/save') { const b = await body(req); saveTasks(b.wf, b.root, b); return json(res, 200, { roots: listTasks(b.wf) }); }
    if (req.method === 'POST' && url.pathname === '/api/tasks/stop') { const b = await body(req); stopTask(`${b.root}\n${b.label}`); return json(res, 200, { ok: true }); }
    if (req.method === 'GET' && url.pathname === '/api/state') return json(res, 200, { agents: Object.values(agents), links, workflows: Object.values(workflows) });
    // Used by mcp-relay.js for list_agents: agents we own that can receive messages (stopped ones resume when messaged).
    if (req.method === 'GET' && url.pathname === '/api/agents') {
      const self = agents[url.searchParams.get('self')];
      return json(res, 200, owned().filter((a) => !self || a.wf === self.wf).map((a) => ({ name: a.id, title: a.title, status: a.status, parent: a.parent })));
    }
    if (req.method === 'POST' && url.pathname === '/api/agents') {
      const b = await body(req);
      if (!String(b.task || '').trim()) return json(res, 400, { error: 'Write a task first' });
      return json(res, 200, { id: createTop({ task: String(b.task).trim(), model: b.model, wf: b.wf, images: b.images, tpls: b.templates }).id });
    }
    if (req.method === 'POST' && /^\/api\/edit(or)?$/.test(url.pathname) && !/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Send JSON' });
    if (req.method === 'POST' && url.pathname === '/api/edit') return json(res, 200, await openInEditor((await body(req)).file));
    if (req.method === 'POST' && url.pathname === '/api/editor') { setEditor((await body(req)).editor); return json(res, 200, { editor: prefs.editor }); }
    if (req.method === 'POST' && url.pathname === '/api/pick-folders') return json(res, 200, { dirs: await pickFolders() });
    if (req.method === 'POST' && url.pathname === '/api/workflows') { const b = await body(req); return json(res, 200, newWorkflow(b.name, b.dirs, b.hue)); }
    if (req.method === 'DELETE' && mw) {
      const w = workflows[decodeURIComponent(mw[1])];
      if (!w) return json(res, 404, { error: 'No such workflow' });
      return json(res, 200, deleteWorkflow(w));
    }
    // Edit: any of name, dirs, hue, openChats (the page's open chat columns), phase (the phase it shows).
    if (req.method === 'POST' && mw) {
      const w = workflows[decodeURIComponent(mw[1])], b = await body(req), name = String(b.name || '').trim();
      if (!w) return json(res, 404, { error: 'No such workflow' });
      if ('name' in b && !name) return json(res, 400, { error: 'Write a name first' });
      const dirs = 'dirs' in b ? cleanDirs(b.dirs) : w.dirs;
      if (name) w.name = clip(name, 60);
      w.dirs = dirs;
      if (Array.isArray(b.openChats)) w.openChats = b.openChats.filter((id) => agents[id] && agents[id].wf === w.id).slice(0, 3);
      if (Number.isInteger(b.phase) && b.phase >= 0) w.phase = b.phase;
      if (okHue(b.hue)) w.hue = b.hue;
      emit({ t: 'workflows', workflows: Object.values(workflows) });
      save(w.id);
      return json(res, 200, w);
    }
    if (req.method === 'POST' && url.pathname === '/api/relay') return json(res, 200, relay(await body(req)));
    if (req.method === 'POST' && m) {
      const a = agents[decodeURIComponent(m[1])];
      if (!a) return json(res, 404, { error: 'No such agent' });
      const b = await body(req);
      if (m[2] === 'stop') { stopAgent(a); return json(res, 200, { ok: true }); }
      if (m[2] === 'interrupt') { interruptAgent(a); return json(res, 200, { ok: true }); }
      if (m[2] === 'permit') { permit(a, String(b.rid), !!b.allow, !!b.always); return json(res, 200, { ok: true }); }
      if (m[2] === 'rename') {
        const title = String(b.title || '').trim();
        if (!title) return json(res, 400, { error: 'Write a name first' });
        a.title = clip(title, 80); touch(a); save(a.wf);
        return json(res, 200, { ok: true });
      }
      if (a.kind === 'builtin') return json(res, 400, { error: `Started by ${a.owner}; message it through its parent` });
      if (m[2] === 'send') {
        const text = String(b.text || '').trim(), imgs = saveImages(b.images), t = useTemplates(b.templates, a.wf);
        if (!text && !imgs.length) return json(res, 400, { error: 'Write a message or attach an image first' });
        return json(res, 200, deliver(a, t.text + text, { k: 'user', from: 'you', ...(imgs.length && { imgs }), ...(t.tpls.length && { shown: text, tpls: t.tpls }) }));
      }
      if (!String(b.text || b.task || '').trim()) return json(res, 400, { error: 'Write a message first' });
      if (m[2] === 'sub') return json(res, 200, { id: createFork(a, { task: String(b.task).trim(), model: b.model }).id });
      if (m[2] === 'connect') return json(res, 200, connect(a, b));
    }
    res.writeHead(404); res.end();
  } catch (e) {
    json(res, e.code && e.code >= 400 && e.code < 600 ? e.code : 400, { error: e.message });
  }
});


fs.mkdirSync(WF_DIR, { recursive: true });
fs.mkdirSync(LOG_DIR, { recursive: true });
fs.mkdirSync(IMG_DIR, { recursive: true });
loadPrefs();
initOutline();
restore({ onLine, asksEnd, pickHue, fx: replayFx });
if (!Object.keys(workflows).length) newWorkflow('First workflow');
pollFiles();
fetchCommands();
setInterval(pollFiles, 2000).unref();
server.listen(PORT, '127.0.0.1', () => console.log(`Lookout POC on http://localhost:${PORT} (default cwd for claude: ${REPO}, store: ${HOME})`));
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 20000).unref();

// Shutdown saves first, then stops the children and waits briefly so their exits are logged as stopped by the server.
function shutdown() {
  if (flags.closing) return process.exit(0); // a second Ctrl+C does not wait
  flags.closing = true;
  flush();
  for (const p of Object.values(procs)) { p.stopped = 'server'; p.child.kill('SIGTERM'); }
  stopTasks();
  const t0 = Date.now();
  (function wait() {
    if (Object.keys(procs).length && Date.now() - t0 < 3000) return setTimeout(wait, 50);
    flush();
    process.exit(0);
  })();
}
process.on('exit', () => { for (const p of Object.values(procs)) p.child.kill('SIGTERM'); stopTasks(); });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
