// Which checkouts belong to a workflow: inside one of its folders (a worktree by its main checkout too), or holding one.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inDirs } from '../../web/js/util.js';

const dirs = ['/u/floss', '/u/work'];
const co = (top, main = top) => ({ top, main });

test('a checkout that is a folder, or inside one, belongs', () => {
  assert.equal(inDirs(co('/u/floss'), dirs), true);
  assert.equal(inDirs(co('/u/work/api'), dirs), true);
});

test('a worktree outside the folders belongs by its main checkout', () => {
  assert.equal(inDirs(co('/tmp/wt/floss-x', '/u/floss'), dirs), true);
});

test('a checkout holding a folder belongs', () => {
  assert.equal(inDirs(co('/u/mono'), ['/u/mono/packages/web']), true);
});

test('a checkout an agent only visited does not belong', () => {
  assert.equal(inDirs(co('/u/payeat/platform'), dirs), false);
  assert.equal(inDirs(co('/u/floss-old'), dirs), false); // a shared prefix is not a parent folder
});
