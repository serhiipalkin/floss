// Merged file blocks: one block, several files as tabs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blockOf, dropTab, mergeLay, swapTab, tabsOf } from '../../web/js/fbtabs.js';

const lay = [{ id: 'chats', col: 0 }, { id: 'f:a', col: 1 }, { id: 'f:b', col: 0 }, { id: 'f:c', col: 1, tabs: ['c', 'd'] }];

test('a plain file block has its own file as its one tab', () => {
  assert.deepEqual(tabsOf({ id: 'f:a', col: 1 }), ['a']);
  assert.equal(blockOf(lay, 'd').id, 'f:c');
  assert.equal(blockOf(lay, 'x'), undefined);
});

test('merging puts the source tabs after the target ones and drops the source', () => {
  const out = mergeLay(lay, 'f:c', 'f:a');
  assert.deepEqual(out, [{ id: 'chats', col: 0 }, { id: 'f:a', col: 1, tabs: ['a', 'c', 'd'] }, { id: 'f:b', col: 0 }]);
});

test('closing a tab keeps the rest; closing the one the id names renames the block after its first tab', () => {
  const m = mergeLay(lay, 'f:b', 'f:a');
  assert.deepEqual(dropTab(m, 'f:a', 'b').lay[1], { id: 'f:a', col: 1 });
  const r = dropTab(lay, 'f:c', 'c');
  assert.equal(r.id, 'f:d');
  assert.deepEqual(r.lay[3], { id: 'f:d', col: 1 });
  const g = dropTab(lay, 'f:b', 'b');
  assert.equal(g.id, null);
  assert.equal(g.lay.length, 3);
});

test('swapping a tab keeps its place; swapping the one the id names renames the block', () => {
  assert.deepEqual(swapTab(lay, 'f:c', 'd', 'e').lay[3], { id: 'f:c', col: 1, tabs: ['c', 'e'] });
  const r = swapTab(lay, 'f:c', 'c', 'e');
  assert.equal(r.id, 'f:e');
  assert.deepEqual(r.lay[3], { id: 'f:e', col: 1, tabs: ['e', 'd'] });
  assert.deepEqual(swapTab(lay, 'f:c', 'c', 'd').lay[3], { id: 'f:d', col: 1 });
  assert.deepEqual(swapTab(lay, 'f:a', 'a', 'b').lay[1], { id: 'f:b', col: 1 });
});
