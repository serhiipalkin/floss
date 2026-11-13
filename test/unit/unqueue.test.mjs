// Up in the composer takes your queued messages back out of the queue to be edited; messages from agents stay queued.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unqueue } from '../../server/agents/delivery.js';
import { procs, waiting } from '../../server/store/state.js';

test('your queued messages come back, oldest first, and their chat items hide', () => {
  const a = { id: 'agent-uq', wf: 'none', items: [
    { k: 'user', from: 'you', text: 'first', queued: true },
    { k: 'msg', from: 'agent-2', text: 'Message from agent-2: hi', queued: true },
    { k: 'user', from: 'you', text: 'tpl text\nsecond', shown: 'second', queued: true },
  ] };
  procs[a.id] = { queue: [
    { text: 'first', item: { k: 'user', from: 'you', imgs: ['x.png'] }, i: 0 },
    { text: 'Message from agent-2: hi', item: { k: 'msg', from: 'agent-2' }, i: 1 },
    { text: 'tpl text\nsecond', item: { k: 'user', from: 'you', shown: 'second', tpls: [{ id: 't1', name: 'T' }] }, i: 2 },
  ] };
  waiting[a.id] = [{ text: 'third', item: { k: 'user', from: 'you' } }];
  assert.deepEqual(unqueue(a), [
    { text: 'first', imgs: ['x.png'], tpls: [] },
    { text: 'second', imgs: [], tpls: ['t1'] },
    { text: 'third', imgs: [], tpls: [] },
  ]);
  assert.deepEqual(procs[a.id].queue.map((q) => q.item.from), ['agent-2']);
  assert.deepEqual(waiting[a.id], []);
  assert.deepEqual(a.items.map((it) => [!!it.queued, !!it.pulled]), [[false, true], [true, false], [false, true]]);
  assert.deepEqual(unqueue(a), [], 'nothing left to take back');
  delete procs[a.id]; delete waiting[a.id];
});
