// The commit graph of one checkout: a Repos row by its id. Read-only git commands only.
import { execFile } from 'node:child_process';
import { scan } from '../store/state.js';

export const gitTop = (id) => { const t = (scan.repos.find((r) => r.id === id) || {}).top; if (!t) throw Object.assign(new Error('Repo not found'), { code: 404 }); return t; };
export const git = (cwd, args) => new Promise((ok, no) => execFile('git', ['-C', cwd, ...args], { maxBuffer: 64 << 20 }, (e, out, err) => e ? no(new Error(String(err || e.message).trim())) : ok(out)));
// Newest first across every ref (as VS Code's and JetBrains' graphs do); "dirty" counts uncommitted changes, shown as a row above HEAD.
export async function gitLog(top, n) {
  const [log, head, st, rem] = await Promise.all([
    git(top, ['log', '--all', '--date-order', `-n${n}`, '--format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%D%x1f%s%x1e']),
    git(top, ['rev-parse', 'HEAD']).catch(() => ''), git(top, ['status', '--porcelain']).catch(() => ''), git(top, ['remote']).catch(() => '')]);
  const commits = log.split('\x1e').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [h, p, an, ae, at, refs, s] = l.split('\x1f');
    return { h, p: p ? p.split(' ') : [], an, ae, at: at * 1000, refs: refs ? refs.split(', ') : [], s };
  });
  return { top, head: head.trim(), remotes: rem.split('\n').filter(Boolean), dirty: st.split('\n').filter(Boolean).length, commits, more: commits.length === n };
}
// One commit's message and changed files (a merge against its first parent, like `git show --first-parent`); "WORK" is the uncommitted changes.
export async function gitCommit(top, h) {
  if (h === 'WORK') {
    const st = await git(top, ['status', '--porcelain', '-uall']);
    return { body: '', files: st.split('\n').filter(Boolean).map((l) => ({ st: l.slice(0, 2).trim(), path: l.slice(3).replace(/^.* -> /, '') })) };
  }
  const [body, num] = await Promise.all([git(top, ['show', '-s', '--format=%B', h]), git(top, ['diff-tree', '--root', '-r', '-m', '--first-parent', '--no-commit-id', '--numstat', h])]);
  return { body: body.trim(), files: num.split('\n').filter(Boolean).map((l) => { const [a, d, ...p] = l.split('\t'); return { a, d, path: p.join('\t') }; }) };
}
export const gitDiff = (top, h, f) => h === 'WORK' ? git(top, ['diff', 'HEAD', '--', f]) : git(top, ['diff-tree', '--root', '-p', '-m', '--first-parent', '--no-commit-id', h, '--', f]);
export const sha = (h) => { if (h !== 'WORK' && !/^[0-9a-f]{40}$/.test(h || '')) throw new Error('Not a commit hash'); return h; };
