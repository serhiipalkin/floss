import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Saves are debounced writes into the store, so point it at a throwaway one before config is first imported.
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'floss-proj-'));
process.env.FLOSS_HOME = tmp;
const { PROJ_DIR, WF_DIR } = await import('../../server/config.js');
for (const d of [PROJ_DIR, WF_DIR]) fs.mkdirSync(d, { recursive: true });
const { projects, workflows } = await import('../../server/store/state.js');
const { migrateProjects } = await import('../../server/projects/migrate.js');
const { flush } = await import('../../server/store/persist.js');
after(() => { flush(); fs.rmSync(tmp, { recursive: true, force: true }); });

const reset = () => { for (const o of [projects, workflows]) for (const k of Object.keys(o)) delete o[k]; };

test('migrate gives every workflow without a project its own project', () => {
  reset();
  workflows['wf-1'] = { id: 'wf-1', name: 'Alpha', dirs: ['/nope/a', '/nope/b'] };
  workflows['wf-2'] = { id: 'wf-2', name: 'Beta', dirs: [] };
  migrateProjects();
  assert.equal(Object.keys(projects).length, 2);
  for (const w of Object.values(workflows)) {
    const p = projects[w.project];
    assert.ok(p, `${w.id} has a project`);
    assert.equal(p.name, w.name);
    assert.deepEqual(p.dirs, w.dirs);
    assert.equal(p.layout, null);
    assert.match(p.id, /^proj-\d+$/);
  }
  assert.notEqual(workflows['wf-1'].project, workflows['wf-2'].project);
});

test('migrate is idempotent', () => {
  reset();
  workflows['wf-1'] = { id: 'wf-1', name: 'Alpha', dirs: [] };
  migrateProjects();
  const before = JSON.stringify(projects), ref = workflows['wf-1'].project;
  migrateProjects();
  assert.equal(JSON.stringify(projects), before);
  assert.equal(workflows['wf-1'].project, ref);
});

test('migrate keeps an existing project reference', () => {
  reset();
  projects['proj-9'] = { id: 'proj-9', name: 'Mine', dirs: [], layout: null, created: 1 };
  workflows['wf-1'] = { id: 'wf-1', name: 'Alpha', dirs: [], project: 'proj-9' };
  migrateProjects();
  assert.equal(workflows['wf-1'].project, 'proj-9');
  assert.deepEqual(Object.keys(projects), ['proj-9']);
});
