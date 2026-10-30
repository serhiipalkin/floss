// The git checkout holding a folder: the nearest folder up with a .git. A .git file means a linked worktree ("gitdir: <repo>/.git/worktrees/<name>"),
// whose main checkout is the parent of its commondir. Branch comes from HEAD (a short hash when detached). Plain fs reads, no git process.
import fs from 'node:fs';
import path from 'node:path';
import { git } from '../git/git.js';
import { fileId } from '../ids.js';
import { places } from './places.js';
import { agents } from '../store/state.js';

export function checkout(f) {
  for (let d = f; ; d = path.dirname(d)) {
    let st; try { st = fs.statSync(path.join(d, '.git')); } catch {}
    if (st) {
      let gitdir = path.join(d, '.git'), main = d;
      try {
        if (st.isFile()) {
          gitdir = path.resolve(d, fs.readFileSync(gitdir, 'utf8').match(/^gitdir:\s*(.+)$/m)[1].trim());
          main = path.dirname(path.resolve(gitdir, fs.readFileSync(path.join(gitdir, 'commondir'), 'utf8').trim()));
        }
        const h = headOf(gitdir, path.join(main, '.git'));
        const top = fs.realpathSync(d); main = fs.realpathSync(main); // git keeps resolved paths; a symlinked folder must still match
        return { top, main, wt: main !== top, branch: h.branch || h.sha.slice(0, 7), sha: h.sha };
      } catch { return null; }
    }
    if (d === path.dirname(d)) return null;
  }
}
// A checkout's HEAD: its branch (null when detached) and commit. Branch refs live in the main .git (loose, else packed-refs).
export function headOf(gitdir, common) {
  const head = fs.readFileSync(path.join(gitdir, 'HEAD'), 'utf8').trim(), ref = (head.match(/^ref: (.+)$/) || [])[1];
  if (!ref) return { branch: null, sha: head };
  let sha = ''; try { sha = fs.readFileSync(path.join(common, ref), 'utf8').trim(); } catch { try { sha = (fs.readFileSync(path.join(common, 'packed-refs'), 'utf8').match(new RegExp(`^([0-9a-f]{40}) ${ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm')) || [])[1] || ''; } catch {} }
  return { branch: ref.replace(/^refs\/heads\//, ''), sha };
}
// How a worktree stands against its main checkout's current commit: ahead = its commits the main checkout lacks (the main one is
// out of date), behind = the reverse. Counted with git off the poll, once per pair of commits; the next poll sends the result.
export const divs = {}; // top -> { key, ahead, behind }
export function divergence(c) {
  let m; try { m = headOf(path.join(c.main, '.git'), path.join(c.main, '.git')); } catch { return null; }
  const key = `${m.sha} ${c.sha}`, d = divs[c.top];
  if (!m.sha || !c.sha) return null;
  if (!d || d.key !== key) {
    divs[c.top] = { key, ...(d && { ahead: d.ahead, behind: d.behind }) };
    git(c.top, ['rev-list', '--left-right', '--count', `${m.sha}...${c.sha}`]).then((o) => { const [b, a] = o.trim().split(/\s+/).map(Number); if (divs[c.top].key === key) Object.assign(divs[c.top], { ahead: a, behind: b }); }).catch(() => {});
  }
  const x = divs[c.top];
  return x.ahead == null ? null : { base: m.branch || m.sha.slice(0, 7), ahead: x.ahead, behind: x.behind };
}
// One row per checkout and agent, with the last time that agent was seen there; the page merges or groups them.
export function scanRepos() {
  const out = [], memo = {};
  for (const [id, seen] of Object.entries(places)) {
    if (!agents[id]) continue;
    const by = {};
    for (const [f, at] of Object.entries(seen)) { const c = (memo[f] ??= checkout(f)); if (c && !(by[c.top] && by[c.top].t >= at)) by[c.top] = { id: fileId(c.top), ...c, agent: id, t: at }; }
    out.push(...Object.values(by));
  }
  for (const r of out) if (r.wt) r.div = divergence(r);
  return out.sort((a, b) => b.t - a.t);
}
