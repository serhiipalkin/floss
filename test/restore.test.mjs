// Characterization: the state the server rebuilds from the fixture store, compared with a golden taken before the refactor.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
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
