// One file's history, as WebStorm's Show History: the commits on HEAD that touched it, across renames, and its diff in one of them.
// Read-only git commands only. Paths are literal (a file named [id].js is not a glob), so every call that takes one runs with --literal-pathspecs.
import fs from 'node:fs';
import path from 'node:path';
import { git } from './git.js';

const lit = (top, args) => git(top, ['--literal-pathspecs', ...args]);
const NO_EXT = ['--no-color', '--no-ext-diff', '--no-textconv'];

// The repo a file is in and its path there, from git itself: /var and /tmp are symlinks on macOS, so path.relative can't be trusted.
export async function fileRepo(file) {
  let dir = path.dirname(file), rest = path.basename(file), out; // a deleted file's folder may be gone too: ask from the nearest one that's left
  while (!fs.existsSync(dir) && path.dirname(dir) !== dir) { rest = `${path.basename(dir)}/${rest}`; dir = path.dirname(dir); }
  try { out = await git(fs.realpathSync(dir), ['rev-parse', '--show-toplevel', '--show-prefix']); }
  catch (e) { if (e.code === 'ENOENT' || /not a git repository/i.test(e.message)) throw Object.assign(new Error('Not in a git repository.'), { code: 404 }); throw e; }
  const [top, prefix = ''] = out.split('\n');
  return { top, rel: prefix + rest };
}

// Newest first, merges that change the file included (against their first parent, as historyDiff shows them); an "Uncommitted changes" row on top when the file differs from HEAD. A row's path is the file's name in that commit,
// from the old name on a rename. more: n commits came back, so there may be older ones.
export async function fileHistory(top, rel, n) {
  const [log, work] = await Promise.all([
    lit(top, ['log', '--follow', '-z', '--no-show-signature', '--format=%x1e%H%x1f%an%x1f%ae%x1f%at%x1f%s', '--name-status', '--diff-merges=first-parent', `-n${n}`, 'HEAD', '--', rel]).catch(() => ''),
    workDiff(top, rel).catch(() => ''),
  ]);
  const rows = log.split('\x1e').filter(Boolean).map((rec) => {
    const [head, ...ns] = rec.split('\0').map((t) => t.replace(/^\n+|\n+$/g, '')).filter(Boolean);
    const [h, an, ae, at, s] = head.split('\x1f'), ren = /^[RC]/.test(ns[0] || '');
    return { h, an, ae, at: at * 1000, s, path: ren ? ns[2] : ns[1] || rel, from: ren && ns[0][0] === 'R' ? ns[1] : '' };
  });
  return { rows: work.trim() ? [{ h: 'WORK', an: '', ae: '', at: 0, s: 'Uncommitted changes', path: rel, from: '' }, ...rows] : rows, more: rows.length === n };
}

const workDiff = (top, rel) => git(top, ['--no-optional-locks', '--literal-pathspecs', 'diff', ...NO_EXT, 'HEAD', '--', rel]);
// A commit's diff of the file, against its first parent; the old name too on a rename, or git shows the new name as a whole-file add.
export const historyDiff = (top, row) => row.h === 'WORK' ? workDiff(top, row.path)
  : lit(top, ['diff-tree', '--root', '-p', '-M', '-m', '--first-parent', '--no-commit-id', ...NO_EXT, row.h, '--', row.path, ...(row.from ? [row.from] : [])]);
