// Project layout map: which localStorage keys make up a project layout, and which blocks stay out of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUT_KEY, fromProjLayout, ownBlock, toProjLayout } from '../../web/js/layoutmap.js';

const bound = ['c:a1', 'f:/x/y.md', 'graph~r1', 'files~r1', 'find~q'];
const entries = {
  'floss.lay@w1': [{ id: 'chats', col: 0 }, ...bound.map((id) => ({ id, col: 1 })), { id: 'docs', col: 1 }],
  'floss.lay.2@w1': [{ id: 'mock', col: 0 }],
  'floss.lc@w1': 2, 'floss.lr@w1': [2], 'floss.cc.3@w1': { c: [1], r: [] },
  'floss.lw@w1': { 2: [1, 2] },
  'floss.coll@w1': { chats: true, 'c:a1': true, 'graph~r1': true },
  'floss.fbh@w1': { docs: 300, 'f:/x/y.md': 200, 'find~q': 100 },
  'floss.lay@w2': [{ id: 'other', col: 0 }],
  'floss.cColl@w1': { x: 1 }, 'floss.chatH@w1': 480, 'floss.gRepo@w1': 'r', 'floss.wf': 'w1',
};

test('toProjLayout drops c:, f:, graph~, files~ and find~ blocks from lay', () => {
  const out = toProjLayout(entries, 'w1');
  assert.deepEqual(out['floss.lay'].map((p) => p.id), ['chats', 'docs']);
  assert.ok(bound.every(ownBlock));
  assert.ok(!ownBlock('chats'));
});

test('toProjLayout drops those ids from coll and fbh', () => {
  const out = toProjLayout(entries, 'w1');
  assert.deepEqual(out['floss.coll'], { chats: true });
  assert.deepEqual(out['floss.fbh'], { docs: 300 });
});

test('toProjLayout strips the @wf suffix and ignores other workflows\' keys and unrelated keys', () => {
  const out = toProjLayout(entries, 'w1');
  assert.deepEqual(Object.keys(out).sort(), ['floss.cc.3', 'floss.coll', 'floss.fbh', 'floss.lay', 'floss.lay.2', 'floss.lc', 'floss.lr', 'floss.lw']);
});

test('fromProjLayout round-trips a layout for another workflow id', () => {
  const out = toProjLayout(entries, 'w1'), back = fromProjLayout(out, 'w9');
  assert.ok(Object.keys(back).every((k) => k.endsWith('@w9')));
  assert.deepEqual(toProjLayout(back, 'w9'), out);
});

test('LAYOUT_KEY does not match cColl, chatH or gRepo', () => {
  for (const k of ['floss.cColl@w1', 'floss.chatH@w1', 'floss.gRepo@w1', 'floss.lay', 'floss.lay.6@w1']) assert.ok(!LAYOUT_KEY.test(k), k);
  for (const k of ['floss.lay@w1', 'floss.lc.5@w1', 'floss.lw@w1', 'floss.coll@w1', 'floss.fbh@w1', 'floss.cc.1@w1']) assert.ok(LAYOUT_KEY.test(k), k);
});
