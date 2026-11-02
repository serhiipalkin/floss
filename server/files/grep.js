// Find in files, as in WebStorm: every line that matches a text in the files findFiles lists (git's tracked and untracked, not
// ignored), under all of a workflow's folders or one directory inside them. Options: match case, whole words, regular expression,
// and a file mask (comma-separated globs matched against the file name). Binary files and ones over 2 MB are skipped; the search
// stops after GREP_MAX matching lines. Read-only.
import fs from 'node:fs/promises';
import path from 'node:path';
import { findFiles } from './files.js';
import { workflows, wfFolders } from '../store/state.js';

export const GREP_MAX = 2000, GREP_LINE = 300;
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function grepRe({ q, cs, word, re }) {
  let src = re ? q : reEsc(q);
  if (word) src = `\\b(?:${src})\\b`;
  try { return new RegExp(src, cs ? 'g' : 'gi'); } catch (e) { throw new Error(`Not a valid regular expression: ${e.message}`); }
}
export function maskRe(mask) {
  const gs = String(mask || '').split(',').map((g) => g.trim()).filter(Boolean);
  return gs.length ? new RegExp(`^(?:${gs.map((g) => g.split('*').map((p) => p.split('?').map(reEsc).join('.')).join('.*')).join('|')})$`, 'i') : null;
}
// One line as the page shows it: at most GREP_LINE characters, starting a little before the first match, with the matches' [start, end).
export function grepLine(line, rx) {
  const m = [];
  rx.lastIndex = 0;
  for (let r; (r = rx.exec(line));) { if (!r[0]) { rx.lastIndex++; continue; } m.push([r.index, r.index + r[0].length]); }
  if (!m.length) return null;
  const from = line.length > GREP_LINE && m[0][0] > 40 ? m[0][0] - 40 : 0, t = line.slice(from, from + GREP_LINE).replace(/\s+$/, '');
  return { t, m: m.map(([s, e]) => [s - from, Math.min(e - from, t.length)]).filter(([s]) => s < t.length) };
}
export async function grepFiles(wf, { q, dir, cs, word, re, mask }) {
  const w = workflows[wf];
  if (!w) throw Object.assign(new Error('No such workflow'), { code: 404 });
  if (!q) return { files: [], lines: 0, more: false };
  const rx = grepRe({ q, cs, word, re }), mk = maskRe(mask), d = dir && path.resolve(dir);
  if (d && !wfFolders(w).some((r) => d === r || d.startsWith(r + path.sep))) throw new Error('That directory is not in a folder of this workflow');
  const todo = (await findFiles(wf)).flatMap(({ root, files }) => files.map((p) => ({ root, path: p, f: path.join(root, p) })))
    .filter((x) => (!d || x.f.startsWith(d + path.sep)) && (!mk || mk.test(path.basename(x.path))));
  const files = [];
  let lines = 0, more = false;
  for (let i = 0; i < todo.length && !more; i += 32) {
    const got = await Promise.all(todo.slice(i, i + 32).map(async (x) => {
      try { const st = await fs.stat(x.f); if (!st.isFile() || st.size > 2 << 20) return null; const b = await fs.readFile(x.f); return b.subarray(0, 8000).includes(0) ? null : b.toString('utf8'); } catch { return null; }
    }));
    got.forEach((text, j) => {
      if (text == null || more) return;
      const hits = [];
      text.split('\n').forEach((l, n) => { if (more) return; const h = grepLine(l, rx); if (h) { hits.push({ n: n + 1, ...h }); if (++lines >= GREP_MAX) more = true; } });
      if (hits.length) files.push({ root: todo[i + j].root, path: todo[i + j].path, hits });
    });
  }
  return { files, lines, more };
}
