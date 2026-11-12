import { test } from 'node:test';
import assert from 'node:assert/strict';
import { byOrder, byNum, byCreated, shown, pickInProject, nextWf, fullOrder, running, becameArchived, inTabOrder } from '../../web/js/tabs.js';

const ids = (xs) => xs.map((x) => x.id);

test('byOrder puts ordered items first, then the rest by the fallback', () => {
  assert.deepEqual(ids([{ id: 'b', order: 1 }, { id: 'c' }, { id: 'a', order: 0 }].sort(byOrder(byNum))), ['a', 'b', 'c']);
  assert.deepEqual(ids([{ id: 'p-10' }, { id: 'p-2' }].sort(byOrder(byNum))), ['p-2', 'p-10']);
  assert.deepEqual(ids([{ id: 'x', created: 5 }, { id: 'y', created: 1 }].sort(byOrder(byCreated))), ['y', 'x']);
  assert.deepEqual(ids([{ id: 'p-3', order: 0 }, { id: 'p-1', order: 0 }].sort(byOrder(byNum))), ['p-1', 'p-3'], 'equal order ties on the fallback');
});

test('shown drops archived items unless asked or selected', () => {
  const xs = [{ id: 'a' }, { id: 'b', archived: true }];
  assert.deepEqual(ids(shown(xs, false)), ['a']);
  assert.deepEqual(ids(shown(xs, true)), ['a', 'b']);
  assert.deepEqual(ids(shown(xs, false, 'b')), ['a', 'b']);
});

const P = [{ id: 'proj-1', order: 0 }, { id: 'proj-2', order: 1 }, { id: 'proj-3', order: 2 }];
const W = [
  { id: 'wf-1', project: 'proj-1', created: 1 },
  { id: 'wf-2', project: 'proj-1', created: 2 },
  { id: 'wf-3', project: 'proj-2', created: 3, archived: true },
  { id: 'wf-4', project: 'proj-3', created: 4 },
];

test('pickInProject prefers the last opened, skipping archived ones unless asked', () => {
  assert.equal(pickInProject(W, 'proj-1', { 'proj-1': 'wf-2' }), 'wf-2');
  assert.equal(pickInProject(W, 'proj-1', {}), 'wf-1');
  assert.equal(pickInProject(W, 'proj-1', { 'proj-1': 'wf-4' }), 'wf-1', 'a last from another project is ignored');
  assert.equal(pickInProject(W, 'proj-2', { 'proj-2': 'wf-3' }), null);
  assert.equal(pickInProject(W, 'proj-2', { 'proj-2': 'wf-3' }, true), 'wf-3');
});

test('nextWf stays in the project, then crosses to the next project, else null', () => {
  const w1 = W.map((w) => (w.id === 'wf-1' ? { ...w, archived: true } : w));
  assert.equal(nextWf(w1, P, 'wf-1', { 'proj-1': 'wf-1' }), 'wf-2');
  const both = w1.map((w) => (w.id === 'wf-2' ? { ...w, archived: true } : w));
  assert.equal(nextWf(both, P, 'wf-2', {}), 'wf-4', 'proj-2 has only archived workflows');
  const projArch = P.map((p) => (p.id === 'proj-1' ? { ...p, archived: true } : p));
  assert.equal(nextWf(W, projArch, 'wf-1', {}), 'wf-4');
  const all = W.map((w) => ({ ...w, archived: true }));
  assert.equal(nextWf(all, P, 'wf-1', {}), null);
});

test('fullOrder keeps hidden ids next to the shown id before them', () => {
  assert.deepEqual(fullOrder(['a', 'x', 'b', 'y', 'c'], ['c', 'a', 'b'], new Set(['a', 'b', 'c'])), ['c', 'a', 'x', 'b', 'y']);
  assert.deepEqual(fullOrder(['x', 'a', 'b'], ['b', 'a'], new Set(['a', 'b'])), ['x', 'b', 'a']);
  assert.deepEqual(fullOrder(['a', 'b'], ['b', 'a'], new Set(['a', 'b'])), ['b', 'a']);
});

test('running counts working agents of those workflows, not idle or built-in ones', () => {
  const agents = {
    a: { id: 'a', wf: 'wf-1', status: 'working', kind: 'top' },
    b: { id: 'b', wf: 'wf-1', status: 'waiting', kind: 'top' },
    c: { id: 'c', wf: 'wf-1', status: 'working', kind: 'builtin' },
    d: { id: 'd', wf: 'wf-2', status: 'working', kind: 'top' },
    e: { id: 'e', wf: 'wf-1', status: 'working', kind: 'fork' },
  };
  assert.equal(running(agents, new Set(['wf-1'])), 2);
  assert.equal(running(agents, new Set(['wf-1', 'wf-2'])), 3);
  assert.equal(running(agents, new Set()), 0);
});

test('becameArchived is true only for the change from not archived to archived', () => {
  assert.equal(becameArchived({ id: 'a' }, { id: 'a', archived: true }), true);
  assert.equal(becameArchived(undefined, { id: 'a', archived: true }), false);
  assert.equal(becameArchived({ id: 'a', archived: true }, { id: 'a', archived: true }), false);
  assert.equal(becameArchived({ id: 'a', archived: true }, { id: 'a' }), false);
});

test('inTabOrder lists workflows by project tab order, then workflow tab order', () => {
  const ps = [{ id: 'proj-1', order: 1 }, { id: 'proj-2', order: 0 }];
  const ws = [{ id: 'a', project: 'proj-1', created: 1 }, { id: 'b', project: 'proj-2', created: 3 }, { id: 'c', project: 'proj-2', created: 2, order: 0 }, { id: 'd', project: 'proj-1', created: 0 }];
  assert.deepEqual(ids(inTabOrder(ws, ps)), ['c', 'b', 'd', 'a']);
});
