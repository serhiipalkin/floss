import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer } from '../helpers/server.mjs';

// Saves are debounced writes into the store, so point it at a throwaway one before config is first imported.
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'floss-proj-'));
process.env.FLOSS_HOME = tmp;
const { PROJ_DIR, WF_DIR } = await import('../../server/config.js');
for (const d of [PROJ_DIR, WF_DIR]) fs.mkdirSync(d, { recursive: true });
const { projects, workflows } = await import('../../server/store/state.js');
const { migrateProjects } = await import('../../server/projects/migrate.js');
const { flush } = await import('../../server/store/persist.js');
after(() => { flush(); fs.rmSync(tmp, { recursive: true, force: true }); });

const reset = () => { for (const o of [projects, workflows]) for (const k of Object.keys(o)) delete o[k]; };

test('migrate gives every workflow without a project its own project', () => {
  reset();
  workflows['wf-1'] = { id: 'wf-1', name: 'Alpha', dirs: ['/nope/a', '/nope/b'] };
  workflows['wf-2'] = { id: 'wf-2', name: 'Beta', dirs: [] };
  migrateProjects();
  assert.equal(Object.keys(projects).length, 2);
  for (const w of Object.values(workflows)) {
    const p = projects[w.project];
    assert.ok(p, `${w.id} has a project`);
    assert.equal(p.name, w.name);
    assert.deepEqual(p.dirs, w.dirs);
    assert.equal(p.layout, null);
    assert.match(p.id, /^proj-\d+$/);
  }
  assert.notEqual(workflows['wf-1'].project, workflows['wf-2'].project);
});

test('migrate is idempotent', () => {
  reset();
  workflows['wf-1'] = { id: 'wf-1', name: 'Alpha', dirs: [] };
  migrateProjects();
  const before = JSON.stringify(projects), ref = workflows['wf-1'].project;
  migrateProjects();
  assert.equal(JSON.stringify(projects), before);
  assert.equal(workflows['wf-1'].project, ref);
});

test('migrate keeps an existing project reference', () => {
  reset();
  projects['proj-9'] = { id: 'proj-9', name: 'Mine', dirs: [], layout: null, created: 1 };
  workflows['wf-1'] = { id: 'wf-1', name: 'Alpha', dirs: [], project: 'proj-9' };
  migrateProjects();
  assert.equal(workflows['wf-1'].project, 'proj-9');
  assert.deepEqual(Object.keys(projects), ['proj-9']);
});

test('migrate marks the projects it creates for the one-time layout upload', () => {
  reset();
  workflows['wf-1'] = { id: 'wf-1', name: 'Alpha', dirs: [] };
  migrateProjects();
  assert.equal(projects[workflows['wf-1'].project].upload, true);
});

test('migrate numbers projects by workflow age, not restore order', () => {
  reset();
  workflows['wf-10'] = { id: 'wf-10', name: 'Newest', dirs: [], created: 3 };
  workflows['wf-2'] = { id: 'wf-2', name: 'Oldest', dirs: [], created: 1 };
  workflows['wf-9'] = { id: 'wf-9', name: 'Tied later id', dirs: [], created: 2 };
  workflows['wf-3'] = { id: 'wf-3', name: 'Tied earlier id', dirs: [], created: 2 };
  migrateProjects();
  const num = (id) => +workflows[id].project.slice(5);
  const order = Object.keys(workflows).sort((a, b) => num(a) - num(b));
  assert.deepEqual(order, ['wf-2', 'wf-3', 'wf-9', 'wf-10']);
});

test('migrate re-assigns a workflow whose project is a prototype key', () => {
  reset();
  workflows['wf-1'] = { id: 'wf-1', name: 'Alpha', dirs: [], project: 'constructor' };
  migrateProjects();
  assert.match(workflows['wf-1'].project, /^proj-\d+$/);
  assert.ok(Object.hasOwn(projects, workflows['wf-1'].project));
});

// HTTP: the real server on a copy of the fixture store (two workflows, each migrated to a project of its own).
let srv;
before(async () => { srv = await startServer(); });
after(() => srv.stop());
const call = async (method, p, b) => {
  const r = await fetch(srv.url + p, { method, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const state = async () => (await call('GET', '/api/state')).body;
const lowest = async () => (await state()).projects.map((p) => p.id).sort((a, b) => +a.slice(5) - +b.slice(5))[0];

test('workflow created with a project copies the project\'s folders when dirs is omitted', async () => {
  const dir = fs.mkdtempSync(path.join(srv.tmp, 'pd-'));
  const p = (await call('POST', '/api/projects', { name: 'Copy', dirs: [dir] })).body;
  const w = await call('POST', '/api/workflows', { name: 'Child', project: p.id });
  assert.equal(w.status, 200);
  assert.equal(w.body.project, p.id);
  assert.deepEqual(w.body.dirs, [dir]);
});

test('folders that no longer exist are dropped when copying', async () => {
  const keep = fs.mkdtempSync(path.join(srv.tmp, 'keep-')), gone = fs.mkdtempSync(path.join(srv.tmp, 'gone-'));
  const p = (await call('POST', '/api/projects', { name: 'Shrinks', dirs: [keep, gone] })).body;
  fs.rmdirSync(gone);
  const w = (await call('POST', '/api/workflows', { project: p.id })).body;
  assert.deepEqual(w.dirs, [keep]);
});

test('workflow created without a project joins the lowest project id', async () => {
  const w = (await call('POST', '/api/workflows', { name: 'Loose' })).body;
  assert.equal(w.project, await lowest());
});

test('with no project at all one is created from the workflow name', async () => {
  // In process: no API call can leave a store without projects, but a first start (main.js) and the last-workflow auto-create both call newWorkflow like this.
  const { newWorkflow } = await import('../../server/workflows/workflows.js');
  reset();
  const first = newWorkflow('First workflow');
  assert.equal(Object.keys(projects).length, 1);
  assert.equal(projects[first.project].name, 'First workflow');
  assert.equal(newWorkflow('Next').project, first.project);
  assert.equal(Object.keys(projects).length, 1);
  flush();
});

test('deleting the last workflow makes First workflow in a project', async () => {
  for (const w of (await state()).workflows) assert.equal((await call('DELETE', `/api/workflows/${w.id}`)).status, 200);
  const s = await state();
  assert.equal(s.workflows.length, 1);
  assert.equal(s.workflows[0].name, 'First workflow');
  assert.ok(s.projects.some((p) => p.id === s.workflows[0].project));
});

test('a project made by POST /api/projects has no upload flag and ignores ifEmpty', async () => {
  const p = (await call('POST', '/api/projects', { name: 'Lay' })).body;
  assert.ok(!('upload' in p));
  const r = await call('POST', `/api/projects/${p.id}`, { layout: { 'floss.lay@wf-1': '1' }, ifEmpty: true });
  assert.equal(r.status, 200);
  assert.equal(r.body.layout, null);
});

test('a migrated project takes one ifEmpty layout, then the flag is cleared', async () => {
  const a = { 'floss.lay': '1' }, b = { 'floss.lay': '2' };
  assert.equal((await state()).projects.find((p) => p.id === 'proj-1').upload, true);
  const r = (await call('POST', '/api/projects/proj-1', { layout: a, ifEmpty: true })).body;
  assert.deepEqual(r.layout, a);
  assert.ok(!('upload' in r));
  assert.deepEqual((await call('POST', '/api/projects/proj-1', { layout: b, ifEmpty: true })).body.layout, a);
  assert.ok(!('upload' in (await state()).projects.find((p) => p.id === 'proj-1')));
});

test('a plain layout save clears a migrated project\'s upload flag', async () => {
  assert.equal((await state()).projects.find((p) => p.id === 'proj-2').upload, true);
  const r = (await call('POST', '/api/projects/proj-2', { layout: { 'floss.lay': '1' } })).body;
  assert.ok(!('upload' in r));
});

test('layout without ifEmpty overwrites', async () => {
  const p = (await call('POST', '/api/projects', { name: 'Over' })).body;
  await call('POST', `/api/projects/${p.id}`, { layout: { 'floss.a': '1' } });
  const r = await call('POST', `/api/projects/${p.id}`, { layout: { 'floss.b': '2' } });
  assert.deepEqual(r.body.layout, { 'floss.b': '2' });
});

test('a layout must be a plain object of at most 200 floss. keys', async () => {
  const p = (await call('POST', '/api/projects', { name: 'Bad' })).body;
  const many = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [`floss.k${i}`, '']));
  for (const layout of [[], 'x', null, { other: '1' }, many]) assert.equal((await call('POST', `/api/projects/${p.id}`, { layout })).status, 400, JSON.stringify(layout).slice(0, 30));
  const ok = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`floss.k${i}`, '']));
  assert.equal((await call('POST', `/api/projects/${p.id}`, { layout: ok })).status, 200);
});

test('a partial body keeps dirs and layout', async () => {
  const dir = fs.mkdtempSync(path.join(srv.tmp, 'pb-'));
  const p = (await call('POST', '/api/projects', { name: 'Part', dirs: [dir] })).body;
  await call('POST', `/api/projects/${p.id}`, { layout: { 'floss.a': '1' } });
  const r = (await call('POST', `/api/projects/${p.id}`, { name: 'Renamed' })).body;
  assert.equal(r.name, 'Renamed');
  assert.deepEqual(r.dirs, [dir]);
  assert.deepEqual(r.layout, { 'floss.a': '1' });
  assert.equal((await call('POST', `/api/projects/${p.id}`, { name: ' ' })).status, 400);
  assert.equal((await call('POST', '/api/projects/proj-999', { name: 'x' })).status, 404);
});

test('delete project with workflows is 400, an empty one is deleted', async () => {
  const p = (await call('POST', '/api/projects', { name: 'Busy' })).body;
  const w = (await call('POST', '/api/workflows', { name: 'In it', project: p.id })).body;
  const r = await call('DELETE', `/api/projects/${p.id}`);
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'Project still has workflows');
  await call('DELETE', `/api/workflows/${w.id}`);
  assert.equal((await call('DELETE', `/api/projects/${p.id}`)).status, 200);
  assert.ok(!(await state()).projects.some((x) => x.id === p.id));
  assert.equal((await call('DELETE', `/api/projects/${p.id}`)).status, 404);
});

test('moving a workflow changes only its project', async () => {
  const dir = fs.mkdtempSync(path.join(srv.tmp, 'mv-'));
  const from = (await call('POST', '/api/projects', { name: 'From' })).body, to = (await call('POST', '/api/projects', { name: 'To', dirs: [dir] })).body;
  const w = (await call('POST', '/api/workflows', { name: 'Mover', project: from.id, dirs: [srv.work] })).body;
  const r = (await call('POST', `/api/workflows/${w.id}`, { project: to.id })).body;
  assert.equal(r.project, to.id);
  assert.deepEqual(r.dirs, [srv.work]);
  assert.equal(r.name, 'Mover');
});

test('unknown project id is 400 on create and on move', async () => {
  assert.equal((await call('POST', '/api/workflows', { name: 'X', project: 'proj-999' })).status, 400);
  const w = (await call('POST', '/api/workflows', { name: 'Y' })).body;
  assert.equal((await call('POST', `/api/workflows/${w.id}`, { project: 'proj-999' })).status, 400);
  assert.equal((await state()).workflows.find((x) => x.id === w.id).project, w.project);
});

test('a prototype key is not a project', async () => {
  assert.equal((await call('POST', '/api/workflows', { name: 'X', project: 'constructor' })).status, 400);
  const w = (await call('POST', '/api/workflows', { name: 'Y' })).body;
  assert.equal((await call('POST', `/api/workflows/${w.id}`, { project: 'constructor' })).status, 400);
  assert.equal((await call('POST', '/api/projects/constructor', { name: 'x' })).status, 404);
  assert.equal((await call('DELETE', '/api/projects/constructor')).status, 404);
});
