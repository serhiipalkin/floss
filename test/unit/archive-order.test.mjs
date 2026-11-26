import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, ROOT } from '../helpers/server.mjs';

// Archiving and ordering workflows and projects, through the real server on a copy of the fixture store.
let srv;
before(async () => { srv = await startServer(); });
// The summary runs find no claude binary: logged once, then not tried again.
after(async () => { const { stderr } = await srv.stop(); assert.ok((stderr.match(/Summary/g) || []).length <= 1, stderr); });
const call = async (method, p, b) => {
  const r = await fetch(srv.url + p, { method, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const state = async () => (await call('GET', '/api/state')).body;
const wfsOf = async (pid) => (await state()).workflows.filter((w) => w.project === pid);
const orderOf = (xs, ids) => ids.map((id) => xs.find((x) => x.id === id).order);
const num = (id) => +id.slice(id.lastIndexOf('-') + 1);

test('archiving a workflow sets the flag and unarchiving removes the key', async () => {
  const w = (await call('POST', '/api/workflows', { name: 'Done soon' })).body;
  const a = await call('POST', `/api/workflows/${w.id}`, { archived: true });
  assert.equal(a.status, 200);
  assert.equal(a.body.archived, true);
  assert.equal((await state()).workflows.find((x) => x.id === w.id).archived, true);
  const u = (await call('POST', `/api/workflows/${w.id}`, { archived: false })).body;
  assert.ok(!('archived' in u));
  assert.ok(!('archived' in (await state()).workflows.find((x) => x.id === w.id)));
});

test('archiving a project sets the flag and keeps its workflows untouched', async () => {
  const p = (await call('POST', '/api/projects', { name: 'Shelf' })).body;
  const w = (await call('POST', '/api/workflows', { name: 'On shelf', project: p.id })).body;
  const a = (await call('POST', `/api/projects/${p.id}`, { archived: true })).body;
  assert.equal(a.archived, true);
  const after = (await state()).workflows.find((x) => x.id === w.id);
  assert.ok(!('archived' in after));
  assert.equal(after.project, p.id);
  assert.ok(!('archived' in (await call('POST', `/api/projects/${p.id}`, { archived: false })).body));
});

test('a new workflow goes last in its project\'s order, a new project last of all', async () => {
  const p = (await call('POST', '/api/projects', { name: 'Ordered' })).body;
  const a = (await call('POST', '/api/workflows', { name: 'A', project: p.id })).body;
  const b = (await call('POST', '/api/workflows', { name: 'B', project: p.id })).body;
  assert.equal((await call('POST', '/api/workflows/order', { project: p.id, ids: [b.id, a.id] })).status, 200);
  const c = (await call('POST', '/api/workflows', { name: 'C', project: p.id })).body;
  const ws = await wfsOf(p.id);
  assert.deepEqual(orderOf(ws, [b.id, a.id, c.id]), [0, 1, 2]);
  const q = (await call('POST', '/api/projects', { name: 'Newest' })).body;
  const ps = (await state()).projects;
  assert.ok(ps.every((x) => x.id === q.id || !Number.isFinite(x.order) || x.order < q.order));
});

test('workflow order rewrites order 0..n-1 for that project', async () => {
  const p = (await call('POST', '/api/projects', { name: 'Flip' })).body;
  const ids = [];
  for (const n of ['1', '2', '3']) ids.push((await call('POST', '/api/workflows', { name: n, project: p.id })).body.id);
  const rev = [...ids].reverse();
  const r = await call('POST', '/api/workflows/order', { project: p.id, ids: rev });
  assert.equal(r.status, 200, 'not shadowed by the :id route');
  assert.deepEqual(orderOf(await wfsOf(p.id), rev), [0, 1, 2]);
});

test('project order rewrites order for every project', async () => {
  const ids = (await state()).projects.map((p) => p.id).sort((a, b) => num(a) - num(b)).reverse();
  assert.equal((await call('POST', '/api/projects/order', { ids })).status, 200);
  assert.deepEqual(orderOf((await state()).projects, ids), ids.map((_, i) => i));
});

test('a partial or foreign order list is 400 and changes nothing', async () => {
  const p = (await call('POST', '/api/projects', { name: 'Strict' })).body;
  const a = (await call('POST', '/api/workflows', { name: 'A', project: p.id })).body;
  const b = (await call('POST', '/api/workflows', { name: 'B', project: p.id })).body;
  const other = (await call('POST', '/api/workflows', { name: 'Elsewhere' })).body;
  const before = orderOf(await wfsOf(p.id), [a.id, b.id]);
  for (const ids of [[a.id], [a.id, b.id, other.id], [a.id, a.id], [a.id, b.id, b.id]]) {
    const r = await call('POST', '/api/workflows/order', { project: p.id, ids });
    assert.equal(r.status, 400, JSON.stringify(ids));
    assert.equal(r.body.error, 'Send every id once');
  }
  assert.deepEqual(orderOf(await wfsOf(p.id), [a.id, b.id]), before);
  const ps = (await state()).projects.map((x) => x.id);
  assert.equal((await call('POST', '/api/projects/order', { ids: ps.slice(1) })).status, 400);
  assert.equal((await call('POST', '/api/workflows/order', { project: 'proj-999', ids: [] })).status, 400);
});

test('a moved workflow goes last in its new project', async () => {
  const to = (await call('POST', '/api/projects', { name: 'Target' })).body;
  const x = (await call('POST', '/api/workflows', { name: 'X', project: to.id })).body;
  const y = (await call('POST', '/api/workflows', { name: 'Y', project: to.id })).body;
  const m = (await call('POST', '/api/workflows', { name: 'Mover' })).body;
  const r = (await call('POST', `/api/workflows/${m.id}`, { project: to.id })).body;
  assert.ok(r.order > Math.max(...orderOf(await wfsOf(to.id), [x.id, y.id])));
});

test('a workflow made without a project skips archived projects', async () => {
  const ps = (await state()).projects.sort((a, b) => num(a.id) - num(b.id));
  await call('POST', `/api/projects/${ps[0].id}`, { archived: true });
  const w = (await call('POST', '/api/workflows', { name: 'Loose' })).body;
  assert.equal(w.project, ps[1].id);
  for (const p of ps) await call('POST', `/api/projects/${p.id}`, { archived: true });
  const n = (await call('POST', '/api/workflows', { name: 'Fresh start' })).body;
  assert.ok(!ps.some((p) => p.id === n.project));
  for (const p of ps) await call('POST', `/api/projects/${p.id}`, { archived: false });
});

test('archived and order are written to the store', async () => {
  const p = (await call('POST', '/api/projects', { name: 'Kept' })).body;
  const w = (await call('POST', '/api/workflows', { name: 'Kept wf', project: p.id })).body;
  await call('POST', `/api/workflows/${w.id}`, { archived: true });
  await call('POST', `/api/projects/${p.id}`, { archived: true });
  await new Promise((r) => setTimeout(r, 500)); // saves are debounced (200 ms)
  const home = path.join(srv.home, ROOT.replace(/[^a-zA-Z0-9]/g, '-'));
  const wf = JSON.parse(fs.readFileSync(path.join(home, 'workflows', `${w.id}.json`), 'utf8'));
  const pj = JSON.parse(fs.readFileSync(path.join(home, 'projects', `${p.id}.json`), 'utf8'));
  assert.equal(wf.archived, true); assert.equal(wf.order, 0);
  assert.equal(pj.archived, true); assert.ok(Number.isFinite(pj.order));
});

test('archived must be a boolean', async () => {
  const w = (await call('POST', '/api/workflows', { name: 'Strings' })).body;
  const r = await call('POST', `/api/workflows/${w.id}`, { archived: 'false' });
  assert.equal(r.status, 400);
  assert.ok(!('archived' in (await state()).workflows.find((x) => x.id === w.id)));
  const p = (await call('POST', '/api/projects', { name: 'Strings too' })).body;
  assert.equal((await call('POST', `/api/projects/${p.id}`, { archived: 1 })).status, 400);
});

test('a description is saved, marks summarized, and clearing it removes the key', async () => {
  const w = (await call('POST', '/api/workflows', { name: 'Described' })).body;
  const a = (await call('POST', `/api/workflows/${w.id}`, { description: '  Fixed login. ' })).body;
  assert.equal(a.description, 'Fixed login.');
  assert.equal(a.summarized, true);
  const c = (await call('POST', `/api/workflows/${w.id}`, { description: '' })).body;
  assert.ok(!('description' in c));
  assert.equal(c.summarized, true);
});

test('sending the same description does not change summarized', async () => {
  const w = (await call('POST', '/api/workflows', { name: 'Same' })).body;
  const r = (await call('POST', `/api/workflows/${w.id}`, { name: 'X', description: '' })).body;
  assert.ok(!('summarized' in r));
});

test('a non-string description is 400 and changes nothing', async () => {
  const w = (await call('POST', '/api/workflows', { name: 'Typed' })).body;
  const r = await call('POST', `/api/workflows/${w.id}`, { name: 'Y', description: 5 });
  assert.equal(r.status, 400);
  assert.equal((await state()).workflows.find((x) => x.id === w.id).name, 'Typed');
});
