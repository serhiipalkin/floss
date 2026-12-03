// Characterization: status, content type and (normalized) body of every read-only route, compared with a golden.
// Nothing here starts claude, an editor or a task.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, snapshot, normalize, golden, ROOT } from './helpers/server.mjs';

let srv, snap;
before(async () => {
  srv = await startServer();
  snap = await snapshot(srv.url, (s) => s.changes.length > 0);
});
after(() => srv.stop());

test('routes match the golden', async () => {
  const norepo = path.join(srv.tmp, 'norepo'); fs.mkdirSync(norepo); fs.writeFileSync(path.join(norepo, 'x.txt'), 'x\n');
  // Calls are written with {placeholders} so the golden keeps the template, not this run's ids and paths.
  const vars = { work: srv.work, repo: snap.repos[0].id, sha: snap.repos[0].sha, w: encodeURIComponent(srv.work), vis: snap.visuals[0].id, vispath: snap.visuals[0].path, doc: snap.docs[0].id, fixtures: encodeURIComponent(path.join(ROOT, 'test', 'fixtures')), norepo: encodeURIComponent(norepo) };
  const fill = (p) => p.replace(/\{(\w+)\}/g, (_, k) => vars[k]);
  const json = { 'content-type': 'application/json' }, text = { 'content-type': 'text/plain' };
  const calls = [
    ['GET', '/'],
    ['GET', '/visuals/{vis}'],
    ['GET', '/visuals/0000000000000000'],
    ['GET', '/{vispath}'],
    ['GET', '/docs/{doc}'],
    ['GET', '/templates/0000000000000000'],
    ['GET', '/images/00000000000000000000000000000000.png'],
    ['GET', '/api/git/log?repo={repo}&n=5'],
    ['GET', '/api/git/commit?repo={repo}&h={sha}'],
    ['GET', '/api/git/diff?repo={repo}&h={sha}&path=notes.md'],
    ['GET', '/api/git/log?repo=nope'],
    ['GET', '/files/diff?repo={repo}&path=notes.md'],
    ['GET', '/files/history?root={w}&path=notes.md'],
    ['GET', '/files/history?root={w}&path=notes.md&h=0000000000000000000000000000000000000000'],
    ['GET', '/files/history?root={w}&path=../../etc/passwd'],
    ['GET', '/files/history?root=relative&path=x'],
    ['GET', '/files/history?root={norepo}&path=x.txt'],
    ['GET', '/files/view?root={w}&path=notes.md'],
    ['GET', '/files/view?root={w}&path=../../etc/passwd'],
    ['GET', '/files/view?root={fixtures}&path=claude-marker.sh'],
    ['GET', '/files/view?root=relative&path=x'],
    ['GET', '/api/fs/list?wf=wf-1&root={w}&path='],
    ['GET', `/api/fs/list?wf=wf-1&root=/etc&path=`],
    ['GET', '/api/fs/find?wf=wf-1'],
    ['GET', '/api/fs/grep?wf=wf-1&q=TEXT'],
    ['GET', '/api/fs/grep?wf=wf-1&q=TEXT&cs=1'],
    ['GET', '/api/fs/grep?wf=wf-1&q=t.xt&re=1&mask=*.md'],
    ['GET', '/api/fs/grep?wf=wf-1&q=tex&word=1'],
    ['GET', '/api/fs/grep?wf=wf-1&q=doc&dir={w}%2Fsub'],
    ['GET', '/api/fs/grep?wf=wf-1&q=(&re=1'],
    ['GET', '/api/fs/grep?wf=wf-1&q=e&dir=%2Fetc'],
    ['GET', '/api/fs/grep?wf=wf-404&q=e'],
    ['GET', '/api/tasks?wf=wf-1'],
    ['GET', '/api/agents?self=agent-1'],
    ['GET', '/api/agents'],
    ['POST', '/api/tasks/run', text, 'x'],
    ['POST', '/api/tasks/run', json, JSON.stringify({ wf: 'wf-1', root: '{work}', label: 'Say hello' })],
    ['POST', '/api/tasks/run', json, JSON.stringify({ wf: 'wf-1', root: '{work}', label: 'Missing' })],
    ['POST', '/api/tasks/ghostty', json, JSON.stringify({ wf: 'wf-1', root: '{work}', label: 'Missing' })],
    ['POST', '/api/edit', text, 'x'],
    ['POST', '/api/editor', text, 'x'],
    ['POST', '/api/edit', json, JSON.stringify({ file: '{work}/notes.md' })],
    ['POST', '/api/edit', json, JSON.stringify({ file: '/etc/hosts' })],
    ['POST', '/api/edit', json, JSON.stringify({ file: '{work}/no-such-file.md' })],
    ['POST', '/api/relay', json, JSON.stringify({ from: 'agent-1', to: 'agent-1~000001', text: 'hi' })],
    ['POST', '/api/relay', json, JSON.stringify({ from: 'agent-1', to: 'agent-1', text: 'hi' })],
    ['POST', '/api/relay', json, JSON.stringify({ from: 'agent-1', to: 'agent-4', text: 'hi' })],
    ['POST', '/api/agents/agent-404/stop', json, '{}'],
    ['POST', '/api/agents', json, JSON.stringify({ task: 'x', wf: 'wf-404' })],
    ['DELETE', '/api/workflows/wf-404'],
    ['GET', '/nope'],
  ];
  const out = [];
  for (const [method, p, headers, body] of calls) {
    const res = await fetch(srv.url + fill(p), { method, headers, body: body && fill(body) });
    const raw = await res.text();
    if (p === '/') { out.push({ call: 'GET /', status: res.status, type: res.headers.get('content-type'), body: raw === fs.readFileSync(path.join(ROOT, 'web/index.html'), 'utf8') ? 'web/index.html' : raw.slice(0, 80) }); continue; }
    let b = raw;
    try { b = JSON.stringify(normalize(JSON.parse(raw), srv)); } catch { b = normalize(raw, srv); }
    for (const k of ['repo', 'vis', 'doc', 'w']) b = b.replaceAll(vars[k], `{${k}}`);
    out.push({ call: `${method} ${p}`, status: res.status, type: res.headers.get('content-type'),
      body: b.length > 300 ? 'sha256:' + crypto.createHash('sha256').update(b).digest('hex') : b });
  }
  assert.deepEqual(out, golden('routes', out));
});

test('a file on show reports a new version once it changes on disk', async () => {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(srv.work), '..', 'stat-')), f = path.join(dir, 'a.txt');
  fs.writeFileSync(f, 'one');
  const stat = (q) => fetch(`${srv.url}/api/fs/stat?${new URLSearchParams(q)}`).then(async (r) => [r.status, await r.json()]);
  const [st, a] = await stat({ root: dir, path: 'a.txt' });
  assert.equal(st, 200);
  fs.writeFileSync(f, 'two'); fs.utimesSync(f, new Date(), new Date(Date.now() + 5000));
  const [, b] = await stat({ root: dir, path: 'a.txt' });
  assert.notDeepEqual(a, b);
  assert.deepEqual((await stat({ root: dir, path: 'gone.txt' }))[1], { v: '' });
  assert.equal((await stat({ root: dir, path: '../x' }))[0], 400);
  const [ds, d] = await stat({ repo: snap.repos[0].id, path: 'notes.md' });
  assert.equal(ds, 200); assert.match(d.v, /\S/);
  fs.rmSync(dir, { recursive: true });
});
