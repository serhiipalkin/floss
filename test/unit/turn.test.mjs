// The turn under way (a.turn) feeds the chat's live line with when it started; it ends with the turn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onEvent, onPoc } from '../../server/agents/reducer.js';

const fresh = () => {
  const a = { id: 'agent-t', wf: 'none', items: [], status: 'waiting' };
  const p = { busy: false, bg: [], tools: {}, subs: {}, queue: [], fx: { onIdle() { a.status = 'waiting'; }, next() {}, place() {}, setCommands() {}, toolPlaces() {} } };
  return [a, p];
};
test('a message starts a turn, and a reply within it keeps its start time', () => {
  const [a, p] = fresh();
  onPoc(a, p, { type: 'poc', subtype: 'stdin', text: 'go', item: { k: 'user' } });
  const at = a.turn.at;
  assert.equal(typeof at, 'number');
  onEvent(a, p, { type: 'assistant', message: { id: 'm1', content: [{ type: 'text', text: 'hi' }] } });
  onPoc(a, p, { type: 'poc', subtype: 'stdin', text: 'more', item: { k: 'user' } });
  assert.equal(a.turn.at, at);
});

test('the turn ends when the agent goes idle, and when its process ends', () => {
  const [a, p] = fresh();
  onPoc(a, p, { type: 'poc', subtype: 'stdin', text: 'go', item: { k: 'user' } });
  onEvent(a, p, { type: 'result', result: 'done', usage: {} });
  assert.equal(a.turn, undefined);
  onPoc(a, p, { type: 'poc', subtype: 'stdin', text: 'again', item: { k: 'user' } });
  onPoc(a, p, { type: 'poc', subtype: 'exit', code: 0 });
  assert.equal(a.turn, undefined);
});

test('a turn waiting on background tasks is still under way', () => {
  const [a, p] = fresh();
  onPoc(a, p, { type: 'poc', subtype: 'stdin', text: 'go', item: { k: 'user' } });
  onEvent(a, p, { type: 'system', subtype: 'background_tasks_changed', tasks: [{ task_id: 'b1', task_type: 'local_bash', description: 'Run checks' }] });
  onEvent(a, p, { type: 'result', result: 'ok', usage: {} });
  assert.ok(a.turn);
});
