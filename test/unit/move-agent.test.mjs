import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, ROOT } from '../helpers/server.mjs';

// Moving a chat to another workflow, through the real server on a copy of the fixture store:
// wf-1 has agent-1 (top) with its built-in sub-agents and agent-2 (a fork of it); wf-2 has agent-3 and agent-4.
let srv;
before(async () => { srv = await startServer(); });
after(() => srv.stop());
const call = async (method, p, b) => {
  const r = await fetch(srv.url + p, { method, headers: { 'content-type': 'application/json' }, body: b === undefined ? undefined : JSON.stringify(b) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const state = async () => (await call('GET', '/api/state')).body;
const wfOf = (s, id) => s.agents.find((a) => a.id === id).wf;

test('a fork or a built-in sub-agent cannot be moved on its own', async () => {
  const f = await call('POST', '/api/agents/agent-2/move', { wf: 'wf-2' });
  assert.equal(f.status, 400);
  assert.match(f.body.error, /agent-1/);
  assert.equal((await call('POST', '/api/agents/agent-1~000001/move', { wf: 'wf-2' })).status, 400);
  assert.equal(wfOf(await state(), 'agent-2'), 'wf-1');
});

test('moving to a workflow that does not exist is refused', async () => {
  const r = await call('POST', '/api/agents/agent-1/move', { wf: 'wf-404' });
  assert.equal(r.status, 400);
  assert.equal(wfOf(await state(), 'agent-1'), 'wf-1');
});

test('a top agent moves with its forks and built-in sub-agents, and leaves the old workflow\'s chat columns', async () => {
  const r = await call('POST', '/api/agents/agent-1/move', { wf: 'wf-2' });
  assert.equal(r.status, 200);
  const s = await state();
  for (const id of ['agent-1', 'agent-1~000001', 'agent-2']) assert.equal(wfOf(s, id), 'wf-2', id);
  assert.ok(!s.workflows.find((w) => w.id === 'wf-1').openChats.includes('agent-1'));
  // Both workflow files are rewritten (debounced): the agents are saved with wf-2 only.
  await new Promise((res) => setTimeout(res, 400));
  const file = (id) => JSON.parse(fs.readFileSync(path.join(srv.home, ROOT.replace(/[^a-zA-Z0-9]/g, '-'), 'workflows', `${id}.json`), 'utf8'));
  assert.deepEqual(file('wf-1').agents.map((a) => a.id), []);
  assert.deepEqual(file('wf-2').agents.map((a) => a.id).sort(), ['agent-1', 'agent-1~000001', 'agent-2', 'agent-3', 'agent-4']);
});
