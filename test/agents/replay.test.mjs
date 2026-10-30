// Replaying logs on start must never act: no agent process, no line appended to any log.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, snapshot, ROOT } from '../helpers/server.mjs';

test('restore spawns no agent and leaves every log byte-identical', async () => {
  const mark = path.join(fs.mkdtempSync('/tmp/floss-mark-'), 'spawned');
  const srv = await startServer({ env: { CLAUDE_BIN: path.join(ROOT, 'test/fixtures/claude-marker.sh'), MARK: mark } });
  const logs = path.join(srv.home, ROOT.replace(/[^a-zA-Z0-9]/g, '-'), 'logs');
  const before = Object.fromEntries(fs.readdirSync(logs).map((f) => [f, fs.readFileSync(path.join(logs, f), 'utf8')]));
  await snapshot(srv.url, (s) => s.changes.length > 0); // let a file poll run
  const after = Object.fromEntries(fs.readdirSync(logs).map((f) => [f, fs.readFileSync(path.join(logs, f), 'utf8')]));
  await srv.stop();
  assert.deepEqual(after, before);
  assert.equal(fs.existsSync(mark), false, fs.existsSync(mark) && fs.readFileSync(mark, 'utf8'));
  fs.rmSync(path.dirname(mark), { recursive: true });
});
