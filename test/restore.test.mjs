// Characterization: the state the server rebuilds from the fixture store, compared with a golden taken before the refactor.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer, snapshot, normalize, golden } from './helpers/server.mjs';

let srv;
before(async () => { srv = await startServer(); });
after(async () => {
  const { stderr } = await srv.stop();
  // The only expected noise: the slash-command probe cannot start the stub claude.
  assert.deepEqual(stderr.trim().split('\n'), ['Could not list slash commands: spawn /nonexistent/claude ENOENT']);
});

test('restored /api/state matches the golden', async () => {
  const state = normalize(await (await srv.get('/api/state')).json(), srv);
  assert.deepEqual(state, golden('state', state));
});

test('first SSE snapshot matches the golden', async () => {
  const snap = normalize(await snapshot(srv.url, (s) => s.changes.length > 0), srv);
  assert.deepEqual(snap, golden('snapshot', snap));
});

// Project files, restored in this process against a throwaway store (config reads FLOSS_HOME once, at import).
test('project counter stays ahead of project files when index.json is older; a corrupt project file is skipped', async () => {
  const tmp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'floss-proj-'));
  process.env.FLOSS_HOME = tmp;
  const { HOME, WF_DIR, PROJ_DIR } = await import('../server/config.js');
  const { restore } = await import('../server/store/restore.js');
  const { projects, workflows, seqs, nextSeq } = await import('../server/store/state.js');
  for (const d of [WF_DIR, PROJ_DIR]) fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(path.join(HOME, 'index.json'), JSON.stringify({ wfSeq: 1, agentSeq: 0, projSeq: 2 }));
  fs.writeFileSync(path.join(WF_DIR, 'wf-1.json'), JSON.stringify({ id: 'wf-1', name: 'One', dirs: [], created: 1, hue: 10, project: 'proj-5' }));
  fs.writeFileSync(path.join(PROJ_DIR, 'proj-5.json'), JSON.stringify({ id: 'proj-5', name: 'Five', dirs: ['/x'], layout: null, created: 1 }));
  fs.writeFileSync(path.join(PROJ_DIR, 'proj-7.json'), '{ not json');
  const errors = [], error = console.error;
  console.error = (...a) => errors.push(a.join(' '));
  try { restore({ onLine() {}, asksEnd() {}, pickHue: () => 0, fx: {} }); } finally { console.error = error; }
  assert.deepEqual(errors, ['Skipping unreadable proj-7.json']);
  assert.deepEqual(Object.keys(projects), ['proj-5']);
  assert.deepEqual(Object.keys(workflows), ['wf-1']);
  assert.equal(seqs.proj, 5);
  assert.equal(`proj-${nextSeq('proj')}`, 'proj-6');
  fs.rmSync(tmp, { recursive: true, force: true });
});
