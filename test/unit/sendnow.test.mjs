// "Send now": a queued message written mid-turn shows as sent until the CLI's echo (--replay-user-messages) says it was read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { onEvent, onPoc } from '../../server/agents/reducer.js';
import { sendNow } from '../../server/agents/delivery.js';
import { procs } from '../../server/store/state.js';

const fresh = () => {
  let idle = 0;
  const a = { id: 'agent-sn', wf: 'none', items: [], status: 'working' };
  const p = { busy: true, bg: [], tools: {}, subs: {}, queue: [], fx: { onIdle() { idle++; p.busy = false; a.status = 'waiting'; }, next() {}, place() {}, setCommands() {}, toolPlaces() {} } };
  return [a, p, () => idle];
};
const early = { type: 'poc', subtype: 'early', text: 'skip the tests', item: { k: 'user', from: 'you' } };
const echo = (content) => ({ type: 'user', isReplay: true, message: { role: 'user', content } });
const shown = (a) => a.items.filter((it) => !it.moved).map((it) => [it.text, !!it.early, !!it.sentNow, !!it.dropped]);

test('read mid-turn: it moves to where the agent read it', () => {
  const [a, p, idle] = fresh();
  onPoc(a, p, early);
  assert.deepEqual(shown(a), [['skip the tests', true, false, false]]);
  onEvent(a, p, echo('something else')); // the echo of another message
  assert.equal(p.early.length, 1);
  onEvent(a, p, { type: 'assistant', message: { content: [{ type: 'text', text: 'Working' }] } });
  onEvent(a, p, echo('skip the tests'));
  assert.deepEqual(shown(a).map((x) => x.slice(0, 3)), [['Working', false, false], ['skip the tests', false, true]]);
  onEvent(a, p, { type: 'result', result: 'Done', usage: {} });
  assert.equal(idle(), 1);
});

test('a turn that ends before it is read stays busy for the turn that reads it', () => {
  const [a, p, idle] = fresh();
  onPoc(a, p, early);
  onEvent(a, p, { type: 'result', result: 'Story', usage: {} });
  assert.equal(idle(), 0); assert.equal(p.busy, true);
  assert.equal(a.activity, 'Reading your message');
  onEvent(a, p, echo([{ type: 'image', source: {} }, { type: 'text', text: 'skip the tests' }]));
  onEvent(a, p, { type: 'result', result: '4', usage: {} });
  assert.equal(idle(), 1);
});

test('a process that ends first leaves it not delivered', () => {
  const [a, p] = fresh();
  onPoc(a, p, early);
  onPoc(a, p, { type: 'poc', subtype: 'exit', code: 1 });
  assert.equal(a.items[0].dropped, true); assert.equal(a.items[0].early, false);
  assert.deepEqual(p.early, []);
});

// A slash command gets no echo the queue can match (a local one like /mcp runs with none, a skill's is its expanded
// <command-name> form), so sent now it would keep the agent busy for good. It stays queued for a turn of its own, as in Claude Code.
test('a slash command cannot be sent now', () => {
  const a = { id: 'agent-sn-slash', wf: 'none', items: [{ k: 'user', from: 'you', text: '/mcp', queued: true }] };
  const child = { stdin: { write() { throw new Error('written to stdin'); } } };
  procs[a.id] = { child, queue: [{ text: '/mcp', item: { k: 'user', from: 'you' }, i: 0 }] };
  try {
    assert.throws(() => sendNow(a, 0), /slash command/);
    assert.equal(procs[a.id].queue.length, 1); assert.equal(a.items[0].queued, true);
  } finally { delete procs[a.id]; }
});
