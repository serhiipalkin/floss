// The merge requests block reads the MR and PR links a tool call printed; the chat keeps only the output's start, so the links are kept apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onEvent } from '../../server/agents/reducer.js';
import { agents } from '../../server/store/state.js';

test('an MR link past the clipped output is still kept', () => {
  const a = { id: 'agent-mr', wf: 'none', items: [], status: 'working' };
  agents[a.id] = a;
  const p = { busy: true, bg: [], tools: {}, subs: {}, queue: [], fx: { onIdle() {}, next() {}, place() {}, setCommands() {}, toolPlaces() {} } };
  onEvent(a, p, { type: 'assistant', message: { id: 'm1', content: [{ type: 'tool_use', id: 't1', name: 'Bash', input: { command: 'glab mr create' } }] } });
  const out = 'remote: To create a merge request for feat/x, visit:\nremote:   https://gitlab.com/o/r/-/merge_requests/new?merge_request%5Bsource_branch%5D=feat%2Fx\n'
    + 'remote: '.repeat(40) + '\nhttps://gitlab.com/o/r/-/merge_requests/177\nand https://github.com/o/r/pull/12';
  onEvent(a, p, { type: 'user', message: { content: [{ type: 'tool_result', tool_use_id: 't1', content: out }] } });
  const it = a.items.find((x) => x.k === 'tool');
  assert.ok(!it.out.includes('/177'));
  assert.deepEqual(it.mrs, ['https://gitlab.com/o/r/-/merge_requests/177', 'https://github.com/o/r/pull/12']);
  delete agents[a.id];
});
