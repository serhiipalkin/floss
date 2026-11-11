// Sending a stopped agent a message resumes its saved session, also for an agent saved before records kept their folders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, ROOT } from '../helpers/server.mjs';

test('a stopped agent saved without dirs resumes its session when messaged', async () => {
  const mark = path.join(fs.mkdtempSync('/tmp/floss-mark-'), 'spawned');
  const srv = await startServer({ env: { CLAUDE_BIN: path.join(ROOT, 'test/fixtures/claude-marker.sh'), MARK: mark } });
  const res = await fetch(srv.url + '/api/agents/agent-4/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: 'hi' }) });
  const body = await res.json();
  await new Promise((r) => setTimeout(r, 300));
  await srv.stop();
  assert.equal(res.status, 200, JSON.stringify(body));
  assert.match(fs.readFileSync(mark, 'utf8'), /--resume s-4/);
  assert.match(fs.readFileSync(mark, 'utf8'), /--append-system-prompt .*Visual block/);
  fs.rmSync(path.dirname(mark), { recursive: true });
});
