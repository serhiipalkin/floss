import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyPending, addItem, clearKey, clearBlock, newFiles, openAsks } from '../../web/js/notify-pending.js';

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
