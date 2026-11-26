// Archiving writes a workflow's description with a one-off claude run (a stub here), through the real server on the fixture store.
import { test, describe, before, after, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer, ROOT } from '../helpers/server.mjs';

const STUB = path.join(ROOT, 'test', 'fixtures', 'claude-summary.sh');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(env = {}, setup) {
  const srv = await startServer({ env: { CLAUDE_BIN: STUB, SUMMARY_OUT: 'It fixed login.', ...env }, setup });
  srv.call = async (method, p, b) => {
    const r = await fetch(srv.url + p, { method, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  srv.wf = async (id) => (await srv.call('GET', '/api/state')).body.workflows.find((w) => w.id === id);
  // Polls up to 8 s for the workflow to match.
  srv.until = async (id, ok) => {
    for (let t0 = Date.now(); Date.now() - t0 < 8000; await sleep(100)) { const w = await srv.wf(id); if (w && ok(w)) return w; }
    return srv.wf(id);
  };
  return srv;
}
const marks = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n') : []);
const editWf = (file, f) => { const w = JSON.parse(fs.readFileSync(file, 'utf8')); f(w); fs.writeFileSync(file, JSON.stringify(w)); };

describe('archiving a workflow', () => {
  let srv, mark;
  before(async () => { srv = await boot({ MARK: (mark = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'floss-mark-')), 'mark')) }); });
  after(async () => { await srv.stop(); fs.rmSync(path.dirname(mark), { recursive: true, force: true }); });

  test('with history fills the description from an isolated run', async () => {
    assert.equal((await srv.call('POST', '/api/workflows/wf-1', { archived: true })).status, 200);
    const w = await srv.until('wf-1', (x) => x.description);
    assert.equal(w.description, 'It fixed login.');
    assert.equal(w.summarized, true);
    const m = marks(mark);
    assert.equal(m.length, 1);
    assert.match(m[0], /--safe-mode/);
    assert.match(m[0], /--no-session-persistence/);
    assert.doesNotMatch(m[0], /--mcp-config|--bare/);
  });

  test('with a description keeps it and runs nothing', async () => {
    await srv.call('POST', '/api/workflows/wf-2', { description: 'Mine.' });
    await srv.call('POST', '/api/workflows/wf-2', { archived: true });
    await sleep(500);
    assert.equal((await srv.wf('wf-2')).description, 'Mine.');
    assert.equal(marks(mark).length, 1);
  });

  test('with no agents runs nothing and stays unmarked', async () => {
    const n = (await srv.call('POST', '/api/workflows', { name: 'Empty' })).body;
    await srv.call('POST', `/api/workflows/${n.id}`, { archived: true });
    const w = await srv.wf(n.id);
    assert.ok(!('summarized' in w));
    assert.ok(!('description' in w));
    assert.equal(marks(mark).length, 1);
  });
});

test('archiving a project queues its workflows', async () => {
  const srv = await boot();
  try {
    const pid = (await srv.wf('wf-2')).project;
    assert.equal((await srv.call('POST', `/api/projects/${pid}`, { archived: true })).status, 200);
    assert.equal((await srv.until('wf-2', (x) => x.description)).description, 'It fixed login.');
  } finally { await srv.stop(); }
});

// Runs go one at a time, so once a workflow archived after it has its description, the run under test has ended.
describe('while a summary runs (the stub takes 1 s)', () => {
  let srv, dir;
  const mark = () => path.join(dir, 'mark');
  beforeEach(async () => { dir = fs.mkdtempSync(path.join(os.tmpdir(), 'floss-mark-')); srv = await boot({ SUMMARY_SLEEP: '1', MARK: mark() }); });
  afterEach(async () => { await srv.stop(); fs.rmSync(dir, { recursive: true, force: true }); });
  const thenDone = async (other) => {
    await srv.call('POST', `/api/workflows/${other}`, { archived: true });
    assert.equal((await srv.until(other, (x) => x.description)).description, 'It fixed login.');
    assert.equal(marks(mark()).length, 2);
  };

  test('a description written and cleared by hand stays empty', async () => {
    await srv.call('POST', '/api/workflows/wf-2', { archived: true });
    await srv.call('POST', '/api/workflows/wf-2', { description: 'Mine' });
    await srv.call('POST', '/api/workflows/wf-2', { description: '' });
    await thenDone('wf-1');
    const w = await srv.wf('wf-2');
    assert.ok(!('description' in w));
    assert.equal(w.summarized, true);
  });

  test('a deleted workflow stays deleted', async () => {
    await srv.call('POST', '/api/workflows/wf-1', { archived: true });
    assert.equal((await srv.call('DELETE', '/api/workflows/wf-1')).status, 200);
    await thenDone('wf-2');
    assert.ok(!fs.existsSync(path.join(srv.home, ROOT.replace(/[^a-zA-Z0-9]/g, '-'), 'workflows', 'wf-1.json')));
  });

  test('a workflow unarchived meanwhile gets nothing', async () => {
    await srv.call('POST', '/api/workflows/wf-1', { archived: true });
    await srv.call('POST', '/api/workflows/wf-1', { archived: false });
    await thenDone('wf-2');
    const w = await srv.wf('wf-1');
    assert.ok(!('description' in w));
    assert.ok(!('summarized' in w));
  });
});

test('a failed run sets nothing and the server keeps answering', async () => {
  const srv = await boot({ SUMMARY_FAIL: '1' });
  await srv.call('POST', '/api/workflows/wf-1', { archived: true });
  for (let t0 = Date.now(); !/Summary for wf-1 failed/.test(srv.stderr()) && Date.now() - t0 < 8000; ) await sleep(100);
  const w = await srv.wf('wf-1');
  assert.ok(!('description' in w));
  assert.ok(!('summarized' in w));
  const { stderr } = await srv.stop();
  assert.equal(stderr.match(/Summary for wf-1 failed/g).length, 1);
  assert.match(stderr, /Summary for wf-1 failed: Not logged in/);
});

test('at start an archived workflow without a summary gets one', async () => {
  const srv = await boot({}, (store) => editWf(path.join(store, 'workflows', 'wf-1.json'), (w) => (w.archived = true)));
  try { assert.equal((await srv.until('wf-1', (x) => x.description)).description, 'It fixed login.'); }
  finally { await srv.stop(); }
});

test('at start an archived workflow already summarized gets no run', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'floss-mark-')), mark = path.join(dir, 'mark');
  const srv = await boot({ MARK: mark }, (store) => editWf(path.join(store, 'workflows', 'wf-1.json'), (w) => { w.archived = true; w.summarized = true; }));
  try {
    await sleep(1000);
    assert.ok(!('description' in (await srv.wf('wf-1'))));
    assert.deepEqual(marks(mark), []);
  } finally { await srv.stop(); fs.rmSync(dir, { recursive: true, force: true }); }
});
