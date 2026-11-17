import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileHistory, fileRepo, historyDiff } from '../../server/git/history.js';

// A repo where old.txt (8 lines) is renamed to n[1].txt with one line added, n1.txt is deleted, and one more line is left uncommitted.
let top, dir, sha1, sha2;
const plus = (t) => t.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).length;
before(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'floss-hist-')); // unresolved: /var on macOS is a symlink
  top = fs.realpathSync(dir);
  const date = '2026-01-01T00:00:00Z';
  const env = { PATH: '/usr/bin:/bin', HOME: top, GIT_AUTHOR_NAME: 'A', GIT_AUTHOR_EMAIL: 'a@example.com', GIT_COMMITTER_NAME: 'A', GIT_COMMITTER_EMAIL: 'a@example.com', GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
  const git = (...a) => execFileSync('git', a, { cwd: top, env, stdio: 'pipe' }).toString().trim();
  git('init', '-q', '-b', 'main');
  fs.writeFileSync(path.join(top, 'old.txt'), 'a\nb\nc\nd\ne\nf\ng\nh\n');
  fs.writeFileSync(path.join(top, 'n1.txt'), 'x\n');
  git('add', '-A'); git('commit', '-q', '-m', 'one'); sha1 = git('rev-parse', 'HEAD');
  git('rm', '-q', 'n1.txt'); git('mv', 'old.txt', 'n[1].txt');
  fs.appendFileSync(path.join(top, 'n[1].txt'), 'i\n');
  git('commit', '-q', '-am', 'two'); sha2 = git('rev-parse', 'HEAD');
  fs.appendFileSync(path.join(top, 'n[1].txt'), 'j\n');
});
after(() => fs.rmSync(top, { recursive: true, force: true }));

test('fileHistory lists WORK, the rename and the root commit', async () => {
  const { rows, more } = await fileHistory(top, 'n[1].txt', 10);
  assert.deepEqual(rows.map((r) => r.h), ['WORK', sha2, sha1]);
  assert.equal(rows[0].s, 'Uncommitted changes');
  assert.equal(rows[1].from, 'old.txt'); assert.equal(rows[1].path, 'n[1].txt'); assert.equal(rows[1].s, 'two'); assert.equal(rows[1].an, 'A');
  assert.equal(rows[1].at, Date.parse('2026-01-01T00:00:00Z'));
  assert.equal(rows[2].path, 'old.txt'); assert.equal(rows[2].from, '');
  assert.equal(more, false);
});

test('glob characters are literal', async () => {
  const { rows } = await fileHistory(top, 'n1.txt', 10);
  assert.deepEqual(rows.map((r) => r.h), [sha2, sha1]); // its delete and its add, never n[1].txt's rows
  assert.ok(rows.every((r) => r.path === 'n1.txt'));
});

test('historyDiff on a rename shows the edit, not a whole-file add', async () => {
  const { rows } = await fileHistory(top, 'n[1].txt', 10);
  const t = await historyDiff(top, rows[1]);
  assert.match(t, /rename from old\.txt/);
  assert.equal(plus(t), 1);
});

test('historyDiff on the root commit adds every line', async () => {
  const { rows } = await fileHistory(top, 'n[1].txt', 10);
  assert.equal(plus(await historyDiff(top, rows[2])), 8);
});

test('historyDiff on WORK shows the uncommitted line', async () => {
  const { rows } = await fileHistory(top, 'n[1].txt', 10);
  const t = await historyDiff(top, rows[0]);
  assert.equal(plus(t), 1); assert.match(t, /^\+j$/m);
});

test('fileRepo gives top and rel through a symlinked tmp dir', async () => {
  assert.deepEqual(await fileRepo(path.join(dir, 'n[1].txt')), { top, rel: 'n[1].txt' });
});

test('fileRepo outside a repo throws the not-a-repo message', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'floss-norepo-'));
  try { await assert.rejects(fileRepo(path.join(d, 'x.txt')), { message: 'Not in a git repository.', code: 404 }); }
  finally { fs.rmSync(d, { recursive: true, force: true }); }
});

test('n limits and sets more', async () => {
  const { rows, more } = await fileHistory(top, 'n[1].txt', 1);
  assert.deepEqual(rows.map((r) => r.h), ['WORK', sha2]);
  assert.equal(more, true);
});

// Repos of their own: a merge that changes the file on its own (an evil merge), and a file whose folder was deleted.
function repo(build) {
  const t = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'floss-hist-')));
  const env = { PATH: '/usr/bin:/bin', HOME: t, GIT_AUTHOR_NAME: 'A', GIT_AUTHOR_EMAIL: 'a@example.com', GIT_COMMITTER_NAME: 'A', GIT_COMMITTER_EMAIL: 'a@example.com' };
  const git = (...a) => execFileSync('git', a, { cwd: t, env, stdio: 'pipe' }).toString().trim();
  git('init', '-q', '-b', 'main'); build(git, t); return t;
}

test('a merge that changes the file is listed, with its diff against the first parent', async () => {
  let m;
  const t = repo((git, t) => {
    fs.writeFileSync(path.join(t, 'a.txt'), 'a\nb\nc\n'); git('add', '-A'); git('commit', '-q', '-m', 'one');
    git('checkout', '-q', '-b', 'br'); fs.writeFileSync(path.join(t, 'a.txt'), 'A\nb\nc\n'); git('commit', '-q', '-am', 'br edit');
    git('checkout', '-q', 'main'); fs.writeFileSync(path.join(t, 'b.txt'), 'x\n'); git('add', '-A'); git('commit', '-q', '-m', 'main other');
    git('merge', '-q', '--no-commit', 'br'); fs.writeFileSync(path.join(t, 'a.txt'), 'A\nb\nc\nmerged\n'); git('commit', '-q', '-am', 'merge br'); m = git('rev-parse', 'HEAD');
  });
  try {
    const { rows } = await fileHistory(t, 'a.txt', 10), row = rows.find((r) => r.h === m);
    assert.ok(row, 'the merge is listed'); assert.equal(row.path, 'a.txt');
    assert.match(await historyDiff(t, row), /^\+merged$/m);
  } finally { fs.rmSync(t, { recursive: true, force: true }); }
});

test('fileRepo finds the repo of a file whose folder was deleted', async () => {
  const t = repo((git, t) => {
    fs.mkdirSync(path.join(t, 'gone')); fs.writeFileSync(path.join(t, 'gone', 'g.txt'), 'g\n'); git('add', '-A'); git('commit', '-q', '-m', 'add');
    git('rm', '-q', '-r', 'gone'); git('commit', '-q', '-m', 'remove');
  });
  try {
    assert.deepEqual(await fileRepo(path.join(t, 'gone', 'g.txt')), { top: t, rel: 'gone/g.txt' });
    assert.equal((await fileHistory(t, 'gone/g.txt', 10)).rows.length, 2);
  } finally { fs.rmSync(t, { recursive: true, force: true }); }
});
