// A workflow's description: cleanDesc as stored, and transcript, the text the summary run reads.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { cleanDesc, transcript } from '../../server/workflows/summary.js';
import { agents } from '../../server/store/state.js';

beforeEach(() => { for (const id of Object.keys(agents)) delete agents[id]; });
const seed = (id, wf, items) => (agents[id] = { id, wf, items });

test('cleanDesc strips control characters before trimming', () => {
  assert.equal(cleanDesc('  a \u0001'), 'a');
  assert.equal(cleanDesc('a\u0007b\u007f'), 'ab');
  assert.equal(cleanDesc('line\nnext\tx'), 'line\nnext\tx');
});

test('cleanDesc clips to 600 code points ending in an ellipsis', () => {
  assert.equal(cleanDesc('x'.repeat(600)), 'x'.repeat(600));
  const long = cleanDesc('😀'.repeat(700));
  assert.equal([...long].length, 600);
  assert.ok(long.endsWith('😀…'));
});

test('messages and final replies, in time order, labelled by agent', () => {
  seed('agent-1', 'wf-1', [
    { k: 'user', text: 'raw', shown: 'Fix login', at: 1 },
    { k: 'text', text: 'Looking', at: 2 },
    { k: 'tool', name: 'Bash', at: 3 },
    { k: 'text', text: 'Fixed it.', fin: true, at: 6 },
  ]);
  seed('agent-2', 'wf-1', [{ k: 'user', text: 'Check tests', at: 4 }, { k: 'text', text: 'Green.', fin: true, at: 5 }]);
  seed('agent-3', 'wf-2', [{ k: 'user', text: 'Elsewhere', at: 1 }]);
  assert.equal(transcript('wf-1'), 'agent-1 (user): Fix login\nagent-2 (user): Check tests\nagent-2: Green.\nagent-1: Fixed it.');
});

test('moved and pulled messages are left out', () => {
  seed('agent-1', 'wf-1', [{ k: 'user', text: 'gone', moved: true, at: 1 }, { k: 'user', text: 'taken', pulled: true, at: 2 }, { k: 'user', text: 'kept', at: 3 }]);
  assert.equal(transcript('wf-1'), 'agent-1 (user): kept');
});

test('over budget the newest lines are kept', () => {
  seed('agent-1', 'wf-1', [1, 2, 3].map((n) => ({ k: 'user', text: `message ${n}`, at: n })));
  const line = 'agent-1 (user): message 3';
  assert.equal(transcript('wf-1', 2 * (line.length + 1)), `agent-1 (user): message 2\n${line}`);
});

test('a newest line over budget on its own keeps its tail', () => {
  seed('agent-1', 'wf-1', [{ k: 'user', text: 'x'.repeat(50) + 'end', at: 1 }]);
  const t = transcript('wf-1', 20);
  assert.equal(t.length, 20);
  assert.ok(t.endsWith('xend'));
});

test('a workflow with no agents has an empty transcript', () => {
  assert.equal(transcript('wf-1'), '');
});
