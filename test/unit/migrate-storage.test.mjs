// One-time move of the page's saved state from lookout.* keys to floss.*, with the repo folder renamed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { md5, idMap, migrateStorage } from '../../web/js/migrate-storage.js';

const OLD = '/Users/x/projects/lookout', NEW = '/Users/x/projects/floss';
const id = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 16);

test('md5 matches node for ascii and unicode', () => {
  for (const s of ['', 'abc', `${OLD}/notes.md`, 'agent-1\n/x/ü/файл.md', 'x'.repeat(1000)]) assert.equal(md5(s), crypto.createHash('md5').update(s).digest('hex'));
});

test('idMap maps the ids of paths under the old folder to the ids the server now sends', () => {
  const snap = { visuals: [{ id: id(`${NEW}/v.html`), file: `${NEW}/v.html` }], docs: [{ id: id('/other/d.md'), file: '/other/d.md' }],
    repos: [{ id: id(NEW), top: NEW }], changes: [{ id: id(`agent-1\n${NEW}/a.md`), agent: 'agent-1', file: `${NEW}/a.md` }, { id: id(`${NEW}/b.md`), agent: null, file: `${NEW}/b.md` }] };
  assert.deepEqual(idMap(snap, OLD, NEW), {
    [id(`${OLD}/v.html`)]: id(`${NEW}/v.html`), [id(OLD)]: id(NEW), [id(`agent-1\n${OLD}/a.md`)]: id(`agent-1\n${NEW}/a.md`), [id(`${OLD}/b.md`)]: id(`${NEW}/b.md`),
  });
});

test('keys move to floss.*, paths and ids are rewritten, existing floss.* keys win, old keys go', () => {
  const ids = { [id(`${OLD}/v.html`)]: id(`${NEW}/v.html`), [id(OLD)]: id(NEW) };
  const entries = {
    'lookout.wf': '"wf-2"',
    'lookout.varch': JSON.stringify({ [id(`${OLD}/v.html`)]: true }),
    'lookout.fx@wf-1': JSON.stringify({ [`${OLD}\n`]: true, [`${OLD}\nsrc`]: true, [`${OLD}-old\n`]: true }),
    'lookout.favs': JSON.stringify({ 'wf-1': [{ id: `fx:${OLD}\nREADME.md`, t: 'file', name: 'README.md' }] }),
    'lookout.gRepo@wf-1': JSON.stringify(id(OLD)),
    'lookout.cols': '2', 'floss.cols': '3',
    'other.key': '1',
  };
  const { set, del } = migrateStorage(entries, { oldRepo: OLD, newRepo: NEW, ids });
  assert.deepEqual(set, {
    'floss.wf': '"wf-2"',
    'floss.varch': JSON.stringify({ [id(`${NEW}/v.html`)]: true }),
    'floss.fx@wf-1': JSON.stringify({ [`${NEW}\n`]: true, [`${NEW}\nsrc`]: true, [`${OLD}-old\n`]: true }),
    'floss.favs': JSON.stringify({ 'wf-1': [{ id: `fx:${NEW}\nREADME.md`, t: 'file', name: 'README.md' }] }),
    'floss.gRepo@wf-1': JSON.stringify(id(NEW)),
  });
  assert.deepEqual(del.sort(), ['lookout.cols', 'lookout.favs', 'lookout.fx@wf-1', 'lookout.gRepo@wf-1', 'lookout.varch', 'lookout.wf']);
});
