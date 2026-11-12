import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyPending, addItem, bellCount, clearKey, clearBlock, nearest, newFiles, openAsks } from '../../web/js/notify-pending.js';

const item = (block, key) => ({ block, kind: 'doc', label: 'x', key });

test('addItem refuses a key already present', () => {
  const p = emptyPending();
  assert.deepEqual(addItem(p, item('docs', 'a')), { added: true });
  assert.deepEqual(addItem(p, item('docs', 'a')), { added: false });
  assert.equal(p.get('docs').length, 1);
});

test('clearKey returns a block only when its last item went', () => {
  const p = emptyPending();
  addItem(p, item('docs', 'a')); addItem(p, item('docs', 'b'));
  assert.deepEqual(clearKey(p, 'a'), []);
  assert.deepEqual(clearKey(p, 'b'), ['docs']);
  assert.equal(p.has('docs'), false);
});

test('clearBlock returns the removed keys', () => {
  const p = emptyPending();
  addItem(p, item('docs', 'a')); addItem(p, item('docs', 'b')); addItem(p, item('vis', 'c'));
  assert.deepEqual(clearBlock(p, 'docs'), ['a', 'b']);
  assert.deepEqual([...p.keys()], ['vis']);
});

test('newFiles lists ids only in next', () => {
  assert.deepEqual(newFiles(['a'], ['a', 'b']), ['b']);
});

test('openAsks keeps open questions and permission prompts, skips closed, archived and archived-parent agents', () => {
  const q = (rid, state) => ({ k: 'ask', rid, state, qs: [{ question: '?' }] });
  const agents = {
    a: { id: 'a', items: [q('r1'), q('r2', 'answered'), { k: 'ask', rid: 'r3', tool: 'Bash' }, { k: 'ask', rid: 'r4', state: 'denied' }, { k: 'text' }] },
    b: { id: 'b', items: [q('r5')] },
    c: { id: 'c', parent: 'b', items: [q('r6')] },
  };
  assert.deepEqual(openAsks(agents, { b: true }), [
    { block: 'chats', kind: 'ask', label: 'asks a question', key: 'r1', chat: 'a' },
    { block: 'chats', kind: 'ask', label: 'needs permission', key: 'r3', chat: 'a' },
  ]);
  assert.deepEqual(openAsks(agents).map((i) => i.key), ['r1', 'r3', 'r5', 'r6']);
});

test('bellCount counts blocks across workflows: an ask per chat, a doc or visual per workflow, view and block', () => {
  const ask = (wf, chat, key) => ({ kind: 'ask', block: 'chats', wf, chat, key });
  const doc = (wf, phase, key) => ({ kind: 'doc', block: 'docs', wf, phase, key });
  assert.equal(bellCount([]), 0);
  assert.equal(bellCount([ask('w1', 'a', 'r1'), ask('w1', 'a', 'r2'), ask('w1', 'b', 'r3')]), 2);
  assert.equal(bellCount([doc('w1', 0, 'd1'), doc('w1', 0, 'd2'), doc('w1', 1, 'd3'), doc('w2', 0, 'd4')]), 3);
});

test('nearest picks the closest box in the direction, preferring the same row or column', () => {
  const box = (x, y) => ({ x, y, w: 100, h: 50 });
  const grid = [box(0, 0), box(120, 0), box(240, 0), box(0, 70), box(120, 70), box(240, 200)];
  assert.equal(nearest(grid[0], grid, 'right'), 1);
  assert.equal(nearest(grid[1], grid, 'left'), 0);
  assert.equal(nearest(grid[1], grid, 'down'), 4);
  assert.equal(nearest(grid[4], grid, 'up'), 1);
  assert.equal(nearest(grid[4], grid, 'right'), 2); // up a row beats far down
  assert.equal(nearest(grid[0], grid, 'left'), -1);
  assert.equal(nearest(grid[5], grid, 'down'), -1);
  const col = [box(0, 0), box(0, 100), { x: 0, y: -60, w: 40, h: 20 }]; // one column, a tab up and to the left
  assert.equal(nearest(col[1], col, 'left'), -1);
  const card = { x: 0, y: 0, w: 100, h: 80 }, chat = { x: 10, y: 50, w: 80, h: 16 }, below = box(0, 100);
  assert.equal(nearest(card, [card, chat, below], 'down'), 1);
  assert.equal(nearest(chat, [card, chat, below], 'up'), 0);
  assert.equal(nearest(chat, [card, chat, below], 'down'), 2);
});
