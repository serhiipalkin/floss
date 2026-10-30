import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordMark, parseDiff } from '../../server/render/diff.js';

test('parseDiff numbers old and new lines per hunk', () => {
  const h = parseDiff('diff --git a/x b/x\n@@ -1,2 +1,2 @@ fn\n a\n-b\n+c\n\\ No newline at end of file');
  assert.deepEqual(h, [{ head: '@@ -1,2 +1,2 @@ fn', at: 'fn', rows: [{ t: ' ', o: 1, n: 1, s: 'a' }, { t: '-', o: 2, s: 'b' }, { t: '+', n: 2, s: 'c' }] }]);
});

test('wordMark marks only the changed middle, escaped', () => {
  assert.deepEqual(wordMark('let a = 1;', 'let a = 22;'), ['let a = <del>1</del>;', 'let a = <ins>22</ins>;']);
  assert.deepEqual(wordMark('<a>', 'xyz'), ['&lt;a&gt;', 'xyz']);
});
