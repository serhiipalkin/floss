// The page's own files under web/js and web/css: right content types, never cached, nothing outside web/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer, ROOT } from './helpers/server.mjs';

const js = path.join(ROOT, 'web', 'js', 'static-test.js'), css = path.join(ROOT, 'web', 'css', 'static-test.css');
let srv;
before(async () => {
  fs.mkdirSync(path.dirname(js), { recursive: true }); fs.mkdirSync(path.dirname(css), { recursive: true });
  fs.writeFileSync(js, 'export const x = 1;\n'); fs.writeFileSync(css, 'body {}\n');
  srv = await startServer();
});
after(async () => { fs.rmSync(js); fs.rmSync(css); await srv.stop(); });

test('/ serves the page', async () => {
  const r = await srv.get('/');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /^text\/html/);
});

test('a module under /js/ is JavaScript and not cached', async () => {
  const r = await srv.get('/js/static-test.js');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /^text\/javascript/);
  assert.equal(r.headers.get('cache-control'), 'no-cache');
  assert.equal(await r.text(), 'export const x = 1;\n');
});

test('a stylesheet under /css/ is CSS', async () => {
  const r = await srv.get('/css/static-test.css');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /^text\/css/);
});

test('paths outside web/ and missing files are 404', async () => {
  for (const p of ['/js/../../package.json', '/js/%2e%2e/%2e%2e/package.json', '/js/..%2f..%2fpackage.json', '/css/missing.css', '/js/missing.js', '/js/']) {
    const r = await srv.get(p);
    assert.equal(r.status, 404, p);
  }
  assert.equal((await srv.get('/')).status, 200); // still serving
});
