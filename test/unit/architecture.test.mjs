// The server's structure rules: shared state changes only inside server/store/, and no feature imports the router.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../helpers/server.mjs';

const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
const server = files(path.join(ROOT, 'server'));

test('only server/store/ assigns to shared state', () => {
  const bad = [];
  for (const f of server.filter((f) => !f.includes(`${path.sep}store${path.sep}`))) {
    fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (/(?<![\w.])(flags|seqs|scan|prefs)\.\w+\s*(=(?!=)|\+\+|\+=)|\+\+(flags|seqs|scan|prefs)\./.test(l)) bad.push(`${path.relative(ROOT, f)}:${i + 1}`); });
  }
  assert.deepEqual(bad, []);
});

test('no feature imports the router', () => {
  const bad = server.filter((f) => !f.endsWith(path.join('server', 'main.js')) && /from '.*http\/router\.js'/.test(fs.readFileSync(f, 'utf8')));
  assert.deepEqual(bad.map((f) => path.relative(ROOT, f)), []);
});
