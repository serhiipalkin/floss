// The uncommitted changes (git status, untracked files included) of every checkout in Where agents work, one row per file and agent
// that changed it with Write, Edit or MultiEdit (from its chat's tool items, with how many times and when last); a file no agent's
// tool call changed (Bash: sed -i, mv, a formatter; or someone else) gets one row with no agent and its modified time. Committed
// files drop out, and so do edits made before the file's last commit (since). git status and git log run off the poll, one at a time
// per checkout; the next poll uses the result.
import fs from 'node:fs';
import path from 'node:path';
import { labelPath } from '../agents/labels.js';
import { REPO } from '../config.js';
import { git } from '../git/git.js';
import { fileId } from '../ids.js';
import { agents, roots, scan } from '../store/state.js';

export const gitSt = {}; // top -> { busy, files: [{ st, path, since }] | null, since: { 'path': ms } }
export function statusOf(top) {
  const s = (gitSt[top] ||= { busy: false, files: null, since: {} });
  if (!s.busy) {
    s.busy = true;
    git(top, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).then(async (o) => {
      const e = o.split('\0'), files = [];
      for (let i = 0; i < e.length && files.length < 2000; i++) {
        if (e[i].length < 4) continue;
        const xy = e[i].slice(0, 2), st = xy === '??' ? 'U' : (xy.trim()[0] || 'M');
        files.push({ st, path: e[i].slice(3) });
        if (/[RC]/.test(xy)) i++; // a rename's or copy's old path follows
      }
      // When each tracked file was last committed (0 for untracked ones), read again only for files new to the list.
      const since = {};
      for (const f of files) since[f.path] = f.st === 'U' ? 0 : s.since[f.path] ?? +(await git(top, ['log', '-1', '--format=%ct', '--', f.path]).catch(() => '0')) * 1000;
      s.since = since; s.files = files.map((f) => ({ ...f, since: since[f.path] }));
    }).catch(() => { s.files = []; }).finally(() => { s.busy = false; });
  }
  return s.files || [];
}
export function scanChanges() {
  const out = [], rs = roots().sort((a, b) => b.length - a.length), real = {}, by = {};
  const realDir = (d) => (real[d] ??= (() => { try { return fs.realpathSync(d); } catch { return d; } })()); // git keeps resolved paths
  for (const a of Object.values(agents)) for (const it of a.items || []) {
    if (!it || it.k !== 'tool' || !['Write', 'Edit', 'MultiEdit'].includes(it.name)) continue;
    const p = labelPath(it);
    if (!p) continue;
    const f = path.resolve(REPO, p), k = path.join(realDir(path.dirname(f)), path.basename(f)), e = ((by[k] ||= {})[a.id] ||= []);
    e.push(it.at || 0);
  }
  const tops = new Map(scan.repos.map((r) => [r.top, r]));
  for (const [top, r] of tops) for (const x of statusOf(top)) {
    const file = path.join(top, x.path), root = rs.find((d) => file.startsWith(realDir(d) + path.sep)) || null;
    const base = { file, st: x.st, gone: x.st === 'D', path: x.path, root, rpath: root && path.relative(realDir(root), file), repo: { id: r.id, top, branch: r.branch, wt: r.wt } };
    const ed = Object.entries(by[file] || {}).map(([agent, ts]) => [agent, ts.filter((t) => t > x.since)]).filter(([, ts]) => ts.length);
    if (ed.length) for (const [agent, ts] of ed) out.push({ id: fileId(`${agent}\n${file}`), agent, n: ts.length, t: Math.max(...ts), ...base });
    else { let t = 0; try { t = fs.statSync(file).mtimeMs; } catch {} out.push({ id: fileId(file), agent: null, n: 0, t, ...base }); }
  }
  return out.sort((a, b) => b.t - a.t);
}
export const chgTop = (id) => { const c = scan.changes.find((x) => x.repo && x.repo.id === id), r = c ? c.repo : scan.repos.find((x) => x.id === id); if (!r) throw Object.assign(new Error('Repo not found'), { code: 404 }); return r.top; };
