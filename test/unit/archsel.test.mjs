import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archSortOk, archSorted } from '../../web/js/archsel.js';

const ids = (xs) => xs.map((x) => x.id);
const none = () => 0;

test('by name puts numbers in number order, both ways', () => {
  const xs = [{ id: 'a', name: 'wf 10' }, { id: 'b', name: 'wf 2' }, { id: 'c', name: 'Alpha' }];
  assert.deepEqual(ids(archSorted(xs, 'name', 1, none)), ['c', 'b', 'a']);
  assert.deepEqual(ids(archSorted(xs, 'name', -1, none)), ['a', 'b', 'c']);
});

test('by created, newest first when descending', () => {
  const xs = [{ id: 'a', created: 1 }, { id: 'b', created: 3 }, { id: 'c', created: 2 }];
  assert.deepEqual(ids(archSorted(xs, 'created', -1, none)), ['b', 'c', 'a']);
  assert.deepEqual(ids(archSorted(xs, 'created', 1, none)), ['a', 'c', 'b']);
});

test('by modified uses the given time', () => {
  const xs = [{ id: 'a', created: 9 }, { id: 'b', created: 1 }];
  const mod = { a: 1, b: 5 };
  assert.deepEqual(ids(archSorted(xs, 'modified', -1, (w) => mod[w.id])), ['b', 'a']);
});

test('ties keep the input order, and the input is not changed', () => {
  const xs = [{ id: 'a', name: 'x', created: 1 }, { id: 'b', name: 'x', created: 1 }, { id: 'c', name: 'X', created: 1 }];
  assert.deepEqual(ids(archSorted(xs, 'name', -1, none)), ['a', 'b', 'c']);
  assert.deepEqual(ids(archSorted(xs, 'created', 1, none)), ['a', 'b', 'c']);
  assert.deepEqual(ids(xs), ['a', 'b', 'c']);
});

test('an unknown saved column or direction falls back to modified, newest first', () => {
  const xs = [{ id: 'a', name: 'b' }, { id: 'b', name: 'a' }], mod = { a: 1, b: 2 };
  assert.deepEqual(ids(archSorted(xs, 'size', 0, (w) => mod[w.id])), ['b', 'a']);
  assert.deepEqual(ids(archSorted(xs, undefined, undefined, (w) => mod[w.id])), ['b', 'a']);
  assert.deepEqual(archSortOk({ by: 'toString', dir: 2 }), { by: 'modified', dir: -1 });
  assert.deepEqual(archSortOk(null), { by: 'modified', dir: -1 });
  assert.deepEqual(archSortOk({ by: 'name', dir: 1 }), { by: 'name', dir: 1 });
});
