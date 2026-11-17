// The permission mode the CLI reports is on the agent, so the composer can show it and Shift+Tab can go to the next one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onEvent } from '../../server/agents/reducer.js';

const fresh = () => {
  const a = { id: 'agent-x', wf: 'none', items: [], status: 'idle' };
  const p = { busy: false, bg: [], tools: {}, subs: {}, queue: [], fx: { onIdle() {}, next() {}, place() {}, setCommands() {}, toolPlaces() {} } };
  return [a, p];
};

test('the mode comes from initialize before any turn, then from status events', () => {
  const [a, p] = fresh();
  onEvent(a, p, { type: 'control_response', response: { subtype: 'success', request_id: 'r', response: { commands: [], current_permission_mode: 'auto' } } });
  assert.equal(a.mode, 'auto');
  onEvent(a, p, { type: 'system', subtype: 'status', status: null, permissionMode: 'plan' });
  assert.equal(a.mode, 'plan');
  onEvent(a, p, { type: 'system', subtype: 'status', status: 'compacting' });
  assert.equal(a.mode, 'plan', 'a status without a mode keeps it');
});
