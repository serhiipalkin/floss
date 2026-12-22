// Starts the real server as a child process against a copy of the fixture store, so tests see it exactly as it runs.
// Fixture files say @REPO@ for the checkout and @WORK@ for the copied work folder; normalize() turns them back.
import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
const FIX = path.join(ROOT, 'test', 'fixtures');
// Fixture times are in 2001; anything after this is the wall clock of the test run.
const WALL = Date.parse('2020-01-01');

function copy(from, to, swap) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, e.name), d = path.join(to, e.name);
    if (e.isDirectory()) copy(s, d, swap);
    else fs.writeFileSync(d, swap(fs.readFileSync(s, 'utf8')));
  }
}

// The work folder becomes a repo with one commit at a fixed date (stable hashes), then gets an edit and an untracked file,
// so Repos, Changed files and the git routes have something to show.
function gitFixture(work) {
  const date = '2001-01-01T00:00:00Z';
  const env = { PATH: '/usr/bin:/bin', HOME: work, GIT_AUTHOR_NAME: 'Fixture', GIT_AUTHOR_EMAIL: 'f@example.com', GIT_COMMITTER_NAME: 'Fixture', GIT_COMMITTER_EMAIL: 'f@example.com', GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date };
  const git = (...a) => execFileSync('git', a, { cwd: work, env, stdio: 'pipe' });
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'Fixture commit');
  fs.appendFileSync(path.join(work, 'notes.md'), 'Edited after the commit.\n');
  fs.writeFileSync(path.join(work, 'new.txt'), 'untracked\n');
}

// entry: the server's main file, relative to the checkout. env: extra environment for the child.
// setup(storeDir): changes the copied store (home/<repo key>) before the server starts.
// TEST_ENTRY runs the tests against another entry (e.g. the pre-refactor server) to re-baseline goldens.
export async function startServer({ entry = process.env.TEST_ENTRY || 'server/main.js', env = {}, setup } = {}) {
  const tmp = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'floss-test-'));
  const home = path.join(tmp, 'home'), work = path.join(tmp, 'work');
  const swap = (s) => s.replaceAll('@REPO@', ROOT).replaceAll('@WORK@', work);
  const store = path.join(home, ROOT.replace(/[^a-zA-Z0-9]/g, '-'));
  copy(path.join(FIX, 'home'), store, swap);
  if (setup) setup(store);
  copy(path.join(FIX, 'work'), work, swap);
  gitFixture(work);
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [path.join(ROOT, entry)], {
    cwd: ROOT,
    // HOME is the temp dir too, so a server that ignores FLOSS_HOME can never touch the real store.
    env: { PATH: '/usr/bin:/bin', HOME: tmp, FLOSS_PORT: String(port), FLOSS_HOME: home, CLAUDE_BIN: '/nonexistent/claude', TZ: 'UTC', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '', stderr = '';
  child.stdout.on('data', (d) => (stdout += d));
  child.stderr.on('data', (d) => (stderr += d));
  const exited = new Promise((r) => child.on('exit', r));
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`Server did not start:\n${stdout}\n${stderr}`)), 10000);
    child.stdout.on('data', () => { if (stdout.includes(`localhost:${port}`)) { clearTimeout(t); resolve(); } });
    child.on('exit', (c) => { clearTimeout(t); reject(new Error(`Server exited (${c}):\n${stdout}\n${stderr}`)); });
  });
  const url = `http://127.0.0.1:${port}`;
  return {
    port, url, tmp, home, work,
    get: (p) => fetch(url + p),
    stderr: () => stderr, // what the server has written to stderr so far
    async stop() {
      child.kill('SIGTERM');
      await exited;
      fs.rmSync(tmp, { recursive: true, force: true });
      return { stdout, stderr };
    },
  };
}

// First SSE message from /events: the snapshot. ready(snap) waits for the file poll's async git results (polled every 2 s).
export async function snapshot(url, ready = () => true) {
  for (let t0 = Date.now(); ; await new Promise((r) => setTimeout(r, 250))) {
    const s = await firstMessage(url);
    if (ready(s) || Date.now() - t0 > 8000) return s;
  }
}
async function firstMessage(url) {
  const ac = new AbortController();
  const res = await fetch(url + '/events', { signal: ac.signal });
  const reader = res.body.getReader();
  let buf = '';
  while (!buf.includes('\n\n')) buf += new TextDecoder().decode((await reader.read()).value);
  ac.abort();
  return JSON.parse(buf.slice(buf.indexOf('data: ') + 6, buf.indexOf('\n\n')));
}

// Paths back to tokens, wall-clock times to '@NOW@', so output compares across runs and machines.
// Ids that hash a path (md5, 16 hex: of a file, a checkout top, or agent + file) become the tokenized string they hash.
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 16);
export function normalize(v, { work, tmp }) {
  const tok = (x) => x.replaceAll(work, '@WORK@').replaceAll(tmp, '@TMP@').replaceAll(ROOT, '@REPO@').replaceAll(ROOT.replace(/[^a-zA-Z0-9]/g, '-'), '@SLUG@');
  return JSON.parse(JSON.stringify(v, function (k, x) {
    if (k === 'id' && typeof x === 'string') {
      const src = [this.file, this.top, this.file && `${this.agent}\n${this.file}`].find((s) => typeof s === 'string' && md5(s) === x);
      if (src) return 'md5:' + tok(src);
    }
    if (k === 'pid' && typeof x === 'number') return '@PID@';
    if (typeof x === 'string') return tok(x);
    if (typeof x === 'number' && x > WALL && x < 1e14) return '@NOW@';
    return x;
  }));
}

// Compares against test/golden/<name>.json; UPDATE_GOLDEN=1 rewrites it instead.
export function golden(name, actual) {
  const file = path.join(ROOT, 'test', 'golden', `${name}.json`);
  if (process.env.UPDATE_GOLDEN) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(actual, null, 1) + '\n');
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
