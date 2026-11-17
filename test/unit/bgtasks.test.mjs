// An agent's running background tasks (CLI background_tasks_changed) are on the agent, so the page can show them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onEvent, onPoc } from '../../server/agents/reducer.js';

const fresh = () => {
  const a = { id: 'agent-x', wf: 'none', items: [], status: 'working' };
  const p = { busy: true, bg: [], tools: {}, subs: {}, queue: [], fx: { onIdle() {}, next() {}, place() {}, setCommands() {}, toolPlaces() {} } };
  return [a, p];
};
const changed = (...tasks) => ({ type: 'system', subtype: 'background_tasks_changed', tasks: tasks.map(([task_id, task_type, description]) => ({ task_id, task_type, description })) });

test('background tasks are listed on the agent with when each started', () => {
  const [a, p] = fresh();
  onEvent(a, p, changed(['b1', 'local_bash', 'Run checks']));
  assert.equal(a.bg.length, 1);
  assert.deepEqual({ ...a.bg[0], at: 0 }, { id: 'b1', type: 'local_bash', desc: 'Run checks', at: 0 });
  const at = a.bg[0].at;
  onEvent(a, p, changed(['b1', 'local_bash', 'Run checks'], ['b2', 'local_agent', 'Review']));
  assert.equal(a.bg[0].at, at, 'a task keeps its start time');
  onEvent(a, p, changed());
  assert.deepEqual(a.bg, []);
});

test('a turn ending with a background shell still running says what it waits for', () => {
  const [a, p] = fresh();
  onEvent(a, p, changed(['b1', 'local_bash', 'Run checks']));
  onEvent(a, p, { type: 'result', result: 'ok', usage: {} });
  assert.equal(a.activity, 'Waiting for 1 background task: Run checks');
});

test('a process that ends or starts again has no background tasks', () => {
  const [a, p] = fresh();
  onEvent(a, p, changed(['b1', 'local_bash', 'Run checks']));
  onPoc(a, p, { type: 'poc', subtype: 'exit', code: 0 });
  assert.deepEqual(a.bg, []);
  onEvent(a, p, changed(['b1', 'local_bash', 'Run checks']));
  onPoc(a, p, { type: 'poc', subtype: 'spawn' });
  assert.deepEqual(a.bg, []);
});

test('a background task you stop after the turn ended leaves the agent idle, with a note', () => {
  const [a, p] = fresh(); let idle = 0; p.fx.onIdle = () => { idle++; a.status = 'waiting'; };
  onEvent(a, p, changed(['b1', 'local_bash', 'Run checks']));
  onEvent(a, p, { type: 'result', result: 'ok', usage: {} });
  assert.equal(idle, 0);
  onPoc(a, p, { type: 'poc', subtype: 'stoptask', task: 'b1' });
  onEvent(a, p, changed());
  assert.equal(idle, 1); assert.equal(p.busy, false);
  assert.equal(a.items.at(-1).text, 'Background task stopped by you: Run checks');
});

test('a background task that ends by itself waits for the turn the CLI starts', () => {
  const [a, p] = fresh(); let idle = 0; p.fx.onIdle = () => { idle++; };
  onEvent(a, p, changed(['b1', 'local_bash', 'Run checks']));
  onEvent(a, p, { type: 'result', result: 'ok', usage: {} });
  onEvent(a, p, changed());
  assert.equal(idle, 0);
  onEvent(a, p, { type: 'result', result: 'checks passed', usage: {} });
  assert.equal(idle, 1);
});
