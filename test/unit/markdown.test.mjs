import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escH, mdHTML } from '../../server/render/markdown.js';

test('raw HTML in a doc shows as text', () => {
  assert.equal(escH(`<b a="x">'&`), '&lt;b a=&quot;x&quot;&gt;&#39;&amp;');
  assert.ok(!mdHTML('<script>alert(1)</script>').includes('<script>'));
});

test('headings, emphasis, code and lists', () => {
  const h = mdHTML('# Title\n\nSome **bold** and `code`.\n\n- one\n- two');
  assert.match(h, /<h1[^>]*>Title<\/h1>/);
  assert.match(h, /<strong>bold<\/strong>/);
  assert.match(h, /<code>code<\/code>/);
  assert.match(h, /<ul>\s*<li>one<\/li>\s*<li>two<\/li>\s*<\/ul>/);
});
