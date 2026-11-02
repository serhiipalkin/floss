// Find in files: the search expression from its options, file masks, and how a matching line is cut and marked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GREP_LINE, grepLine, grepRe, maskRe } from '../../server/files/grep.js';

test('the options build the expression', () => {
  assert.deepEqual(grepLine('a.b axb A.B', grepRe({ q: 'a.b' })).m, [[0, 3], [8, 11]]);
  assert.deepEqual(grepLine('a.b axb A.B', grepRe({ q: 'a.b', cs: true })).m, [[0, 3]]);
  assert.deepEqual(grepLine('a.b axb A.B', grepRe({ q: 'a.b', re: true, cs: true })).m, [[0, 3], [4, 7]]);
  assert.deepEqual(grepLine('cat concat cat', grepRe({ q: 'cat', word: true })).m, [[0, 3], [11, 14]]);
  assert.equal(grepLine('nothing', grepRe({ q: 'x' })), null);
  assert.throws(() => grepRe({ q: '(', re: true }), /Not a valid regular expression/);
});

test('an expression that matches empty text marks nothing and does not loop', () => {
  assert.equal(grepLine('abc', grepRe({ q: 'x*', re: true })), null);
});

test('file masks are comma-separated globs on the name, any case', () => {
  const m = maskRe('*.js, .nvm?c');
  assert.ok(m.test('a.js') && m.test('A.JS') && m.test('.nvmrc'));
  assert.ok(!m.test('a.jsx') && !m.test('x.nvmrc'));
  assert.equal(maskRe(' , '), null);
});

test('a long line is cut to start a little before its first match', () => {
  const l = `${'x'.repeat(500)}needle${'y'.repeat(500)}`, h = grepLine(l, grepRe({ q: 'needle' }));
  assert.equal(h.t.length, GREP_LINE);
  assert.equal(h.t.slice(h.m[0][0], h.m[0][1]), 'needle');
  assert.equal(h.m[0][0], 40);
});
