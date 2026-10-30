// The one-time Lookout -> Floss migration, on a throwaway home: dry run, real run, second run, boundaries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from './helpers/server.mjs';

const slug = (p) => p.replace(/[^a-zA-Z0-9]/g, '-');
function tree() {
  const home = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'floss-mig-'));
  const repo = path.join(home, 'projects', 'lookout'), next = path.join(home, 'projects', 'floss');
  const w = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
  const store = path.join(home, '.lookout', slug(repo));
  w(path.join(repo, 'README.md'), '# repo\n');
  w(path.join(store, 'workflows', 'wf-1.json'), JSON.stringify({ id: 'wf-1', dirs: [repo, `${repo}-old`], agents: [{ id: 'agent-1', cwd: repo, dirs: [`${repo}/sub`] }] }));
  w(path.join(store, 'logs', 'agent-1.jsonl'), [
    JSON.stringify({ type: 'system', subtype: 'init', cwd: repo }),
    JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'mcp__lookout__send_to', input: { file_path: `${repo}/a.md`, other: `${repo}-old/x`, tilde: '~/projects/lookout/b.md' } }] } }),
    JSON.stringify({ type: 'poc', subtype: 'stdin', text: '[Lookout: you are agent-1.]', at: 1 }),
  ].join('\n') + '\n');
  w(path.join(store, 'trash', 'wf-0-1', 'wf-0.json'), JSON.stringify({ dirs: [repo] }));
  w(path.join(home, '.lookout', 'templates', 't.json'), '{"name":"T"}');
  w(path.join(home, '.claude', 'projects', slug(repo), 's1.jsonl'), JSON.stringify({ cwd: repo, tool: 'mcp__lookout__list_agents' }) + '\n');
  w(path.join(home, '.claude', 'projects', slug(repo), 'memory', 'MEMORY.md'), '- note\n');
  w(path.join(home, '.claude', 'projects', slug(repo) + '-prototype', 'y.jsonl'), JSON.stringify({ cwd: `${repo}/prototype` }) + '\n');
  w(path.join(home, '.claude', 'projects', slug(repo) + '-old', 'x.jsonl'), JSON.stringify({ cwd: `${repo}-old` }) + '\n');
  w(path.join(home, '.claude', 'history.jsonl'), JSON.stringify({ display: 'hi', project: repo }) + '\n' + JSON.stringify({ project: '/elsewhere' }) + '\n');
  w(path.join(home, '.claude.json'), JSON.stringify({ projects: { [repo]: { hasTrustDialogAccepted: true } }, githubRepoPaths: { 'me/lookout': [repo] } }, null, 2));
  return { home, repo, next, store };
}
const run = (t, ...extra) => execFileSync(process.execPath, [path.join(ROOT, 'tools/migrate-to-floss.mjs'), '--home', t.home, '--repo', t.repo, '--new-repo', t.next, '--port', '1', ...extra], { encoding: 'utf8' });
const snapshot = (dir) => {
  const out = {};
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else out[path.relative(dir, p)] = fs.readFileSync(p, 'utf8'); } };
  walk(dir); return out;
};

test('a dry run prints what it would do and changes nothing', () => {
  const t = tree(), before = snapshot(t.home);
  const out = run(t, '--dry-run');
  assert.match(out, /agent-1\.jsonl: 4 replacements/);
  assert.deepEqual(snapshot(t.home), before);
});

test('the real run moves and rewrites everything once, and a second run does nothing', () => {
  const t = tree();
  run(t);
  const s = slug(t.next), store = path.join(t.home, '.floss', s);
  assert.equal(fs.existsSync(path.join(t.home, '.lookout')), false);
  assert.ok(fs.existsSync(path.join(t.next, 'README.md')) && !fs.existsSync(t.repo));
  const wf = JSON.parse(fs.readFileSync(path.join(store, 'workflows', 'wf-1.json'), 'utf8'));
  assert.deepEqual(wf.dirs, [t.next, `${t.repo}-old`]);
  assert.deepEqual([wf.agents[0].cwd, wf.agents[0].dirs[0]], [t.next, `${t.next}/sub`]);
  const log = fs.readFileSync(path.join(store, 'logs', 'agent-1.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.equal(log[0].cwd, t.next);
  assert.deepEqual(log[1].message.content[0], { type: 'tool_use', name: 'mcp__floss__send_to', input: { file_path: `${t.next}/a.md`, other: `${t.repo}-old/x`, tilde: '~/projects/floss/b.md' } });
  assert.equal(log[2].type, 'poc');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(store, 'trash', 'wf-0-1', 'wf-0.json'), 'utf8')).dirs, [t.next]);
  assert.ok(fs.existsSync(path.join(t.home, '.floss', 'templates', 't.json')));
  const cp = path.join(t.home, '.claude', 'projects');
  assert.deepEqual(fs.readdirSync(cp).sort(), [s, s + '-prototype', slug(t.repo) + '-old'].sort());
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(cp, s, 's1.jsonl'), 'utf8')), { cwd: t.next, tool: 'mcp__floss__list_agents' });
  assert.ok(fs.existsSync(path.join(cp, s, 'memory', 'MEMORY.md')));
  const hist = fs.readFileSync(path.join(t.home, '.claude', 'history.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.deepEqual(hist.map((h) => h.project), [t.next, '/elsewhere']);
  const cj = JSON.parse(fs.readFileSync(path.join(t.home, '.claude.json'), 'utf8'));
  assert.deepEqual(cj.projects[t.next], { hasTrustDialogAccepted: true });
  assert.ok(cj.projects[t.repo]);
  assert.deepEqual(cj.githubRepoPaths['me/lookout'], [t.next]);
  const backups = fs.readdirSync(t.home).filter((f) => f.startsWith('.floss-migration-backup'));
  assert.equal(backups.length, 1);
  const after = snapshot(t.home);
  assert.match(run(t), /Nothing to do/);
  assert.deepEqual(snapshot(t.home), after);
});
