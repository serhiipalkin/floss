// send_to reaches an agent in another workflow by name; list_agents still lists only the caller's workflow.
// Fixture: wf-1 has agent-1 and agent-2, wf-2 has agent-3 and agent-4 (stopped).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, ROOT } from '../helpers/server.mjs';

test('send_to delivers to an agent in another workflow and says which workflow it came from', async () => {
  const mark = path.join(fs.mkdtempSync('/tmp/floss-mark-'), 'spawned');
  const srv = await startServer({ env: { CLAUDE_BIN: path.join(ROOT, 'test/fixtures/claude-marker.sh'), MARK: mark } });
  try {
    const listed = await (await srv.get('/api/agents?self=agent-1')).json();
    assert.ok(!listed.some((a) => a.name === 'agent-4'), 'list_agents stays in the caller\'s workflow');
    const res = await fetch(srv.url + '/api/relay', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ from: 'agent-1', to: 'agent-4', text: 'Here is the handoff.' }) });
    assert.equal(res.status, 200, await res.clone().text());
    const s = await (await srv.get('/api/state')).json();
    const msg = s.agents.find((a) => a.id === 'agent-4').items.at(-1);
    assert.equal(msg.k, 'msg');
    assert.equal(msg.text, 'Message from agent-1 (workflow "Fixture workflow"): Here is the handoff.');
    assert.deepEqual(s.links.find((l) => l.from === 'agent-1' && l.to === 'agent-4'), { from: 'agent-1', to: 'agent-4', n: 1 });
    // Both workflow files keep the link (written debounced).
    await new Promise((r) => setTimeout(r, 400));
    for (const wf of ['wf-1', 'wf-2']) {
      const f = JSON.parse(fs.readFileSync(path.join(srv.home, ROOT.replace(/[^a-zA-Z0-9]/g, '-'), 'workflows', `${wf}.json`), 'utf8'));
      assert.ok(f.links.some((l) => l.from === 'agent-1' && l.to === 'agent-4'), wf);
    }
  } finally {
    await srv.stop();
    fs.rmSync(path.dirname(mark), { recursive: true, force: true });
  }
});

test('mcp/relay.js starts and lists send_to and list_agents', async () => {
  const { spawnSync } = await import('node:child_process');
  const input = ['{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}', '{"jsonrpc":"2.0","id":2,"method":"tools/list"}', ''].join('\n');
  const r = spawnSync(process.execPath, [path.join(ROOT, 'mcp/relay.js')], { input, encoding: 'utf8', env: { ...process.env, FLOSS_AGENT: 'agent-1' } });
  assert.equal(r.stderr, '');
  const replies = r.stdout.trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(replies[0].result.serverInfo.name, 'floss');
  assert.deepEqual(replies[1].result.tools.map((t) => t.name), ['list_agents', 'send_to']);
});
