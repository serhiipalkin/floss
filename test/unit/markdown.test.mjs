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

test('a doc page links its relative links to files by full path, so Floss opens them in the panel', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path');
  const { docPage } = await import('../../server/render/pages.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'floss-doc-')), file = path.join(dir, 'specs', 'spec.md');
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, '[a](mock%20up.html) [b](../plans/p.md#step-2) [c](#top) [d](https://x.dev/y)');
  const h = docPage({ file, title: 'spec.md' });
  fs.rmSync(dir, { recursive: true });
  assert.ok(h.includes(`href="vscode://file${encodeURI(path.join(dir, 'specs', 'mock up.html'))}"`));
  assert.ok(h.includes(`href="vscode://file${encodeURI(path.join(dir, 'plans', 'p.md'))}"`));
  assert.ok(h.includes('href="#top"') && h.includes('href="https://x.dev/y"'));
});

test('a doc with a mermaid fence may run the script that draws it, and only then', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), crypto = await import('node:crypto');
  const { docPage, docCsp } = await import('../../server/render/pages.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'floss-md-')), file = path.join(dir, 'd.md');
  fs.writeFileSync(file, '# D\n\n```mermaid\nflowchart LR\n  A --> B\n```\n');
  const html = docPage({ file, title: 'd' }), run = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  assert.ok(docCsp(html).includes(`'sha256-${crypto.createHash('sha256').update(run).digest('base64')}'`));
  assert.match(docCsp(html), /script-src https:\/\/cdn\.jsdelivr\.net\/npm\/mermaid@[\d.]+\/ /);
  fs.writeFileSync(file, '# D\n\nplain\n');
  assert.ok(!docCsp(docPage({ file, title: 'd' })).includes('mermaid'));
  fs.rmSync(dir, { recursive: true });
});

test('every doc page may run its width button script, by hash', async () => {
  const fs = await import('node:fs'), os = await import('node:os'), path = await import('node:path'), crypto = await import('node:crypto');
  const { docPage, docCsp } = await import('../../server/render/pages.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'floss-md-')), file = path.join(dir, 'd.md');
  fs.writeFileSync(file, '# D\n\nplain\n');
  const html = docPage({ file, title: 'd' }), run = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  fs.rmSync(dir, { recursive: true });
  assert.ok(html.includes('id="wbtn"'));
  assert.ok(docCsp(html).includes(`'sha256-${crypto.createHash('sha256').update(run).digest('base64')}'`));
});
