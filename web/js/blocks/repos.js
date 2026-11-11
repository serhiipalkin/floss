// Repos: the git checkouts in this workflow's folders that its agents work in (any view), linked worktrees included, from the folders their tool calls
// and processes point at (the server sends one row per checkout and agent). Rows of the same checkout merge, listing every agent.
import { A, nameOf } from '../agents.js';
import { ago, fileGroups, grpHTML } from './docs.js';
import { isArch } from './flow.js';
import { gRepos } from './graph.js';
import { S, UI, curWf, inWf } from '../state.js';
import { I, esc, inDirs } from '../util.js';

export function mergeRepos(rs) {
  const m = new Map();
  for (const r of rs) { const x = m.get(r.id); if (!x) m.set(r.id, { ...r, agents: [r.agent] }); else { x.t = Math.max(x.t, r.t); if (!x.agents.includes(r.agent)) x.agents.push(r.agent); } }
  return [...m.values()].sort((a, b) => b.t - a.t);
}
export const base = (f) => f.split('/').pop();
// Rows of this workflow's agents in its folders, minus archived ones: an agent archived itself or under an archived parent (archiving
// hides sub-agents too). A checkout outside the folders is one an agent only visited (a `cd` into another project), so it stays out.
export const archUp = (a) => { for (; a; a = A(a.parent)) if (isArch(a)) return true; return false; };
export const repoRows = () => { const ds = wfDirs(); return S.repos.filter((r) => inWf(A(r.agent)) && !archUp(A(r.agent)) && inDirs(r, ds)); };
// A worktree against its main checkout's current commit: commits it has that the main checkout lacks mean the main one is out of date.
export const s_ = (n) => n === 1 ? '' : 's';
export function divHTML(r) {
  const d = r.div;
  if (!d) return '';
  if (!d.ahead && !d.behind) return `<span class="mtag ok" title="Same commit as ${esc(d.base)} in ${esc(base(r.main))}">Same as ${esc(d.base)}</span>`;
  return (d.ahead ? `<span class="mtag" title="${esc(base(r.main))} (${esc(d.base)}) lacks ${d.ahead} commit${s_(d.ahead)} from this worktree">${d.ahead} ahead of ${esc(d.base)}</span>` : '')
    + (d.behind ? `<span class="mtag ok" title="This worktree lacks ${d.behind} commit${s_(d.behind)} from ${esc(d.base)}">${d.behind} behind ${esc(d.base)}</span>` : '');
}
// On a main checkout: the listed worktrees of it that have commits it lacks.
export function staleHTML(r) {
  if (r.wt) return '';
  const ws = gRepos().filter((w) => w.wt && w.main === r.top && w.div && w.div.ahead);
  return ws.length ? `<div class="row" style="font-size:11px;flex-wrap:wrap;gap:4px"><span class="mtag">Out of date</span>${ws.map((w) => `<span class="faint" title="${esc(w.top)}">${w.div.ahead} commit${s_(w.div.ahead)} in ${esc(w.branch)} (${esc(base(w.top))})</span>`).join('<span class="faint">·</span>')}</div>` : '';
}
// Repos: the folders this workflow was given (wfDirs).
// A workflow's folders, as the server's wfFolders: its own, else (none given) the Floss repo.
export const foldersOf = (w) => (w && w.dirs && w.dirs.length ? w.dirs : [S.repo].filter(Boolean));
export const wfDirs = () => foldersOf(curWf());
export const wdirsHTML = () => `<div class="slist">${wfDirs().map((d) => `<div class="vrow"><div class="row">${I('folder')}<b class="ell" style="flex:1">${esc(base(d))}</b>${d === S.repo ? '<span class="faint" style="font-size:11px">This repo</span>' : ''}</div><div class="mono faint ell" style="font-size:11px" title="${esc(d)}">${esc(d.replace(/^\/Users\/[^/]+/, '~'))}</div></div>`).join('')}</div>`;
export function reposHTML() {
  const rs = repoRows();
  if (!rs.length) return `<div class="empty">The git repositories and worktrees in this workflow's folders that its agents read, write or run commands in land here, newest first.</div>`;
  const row = (r) => `<div class="vrow"><div class="row">${I(r.wt ? 'branch' : 'folder')}<b class="ell" style="flex:1">${esc(base(r.top))}</b><span class="mono faint ell" style="font-size:11px;max-width:45%" title="Branch">${esc(r.branch)}</span><button data-act="graph" data-id="${r.id}" title="Show this repo's commits in the Git graph block">Graph</button></div>
    <div class="row faint" style="font-size:11px"><span class="mono ell" style="flex:1" title="${esc(r.top)}">${esc(r.top.replace(/^\/Users\/[^/]+/, '~'))}</span><span title="${esc(new Date(r.t).toLocaleString())}">${ago(r.t)}</span></div>
    ${r.wt ? `<div class="row faint" style="font-size:11px;flex-wrap:wrap"><span class="ell" title="${esc(r.main)}">Worktree of ${esc(base(r.main))}</span>${divHTML(r)}</div>` : ''}${staleHTML(r)}
    <div class="row faint" style="font-size:11px;flex-wrap:wrap;gap:4px">by ${r.agents.map((id) => A(id)).filter(Boolean).map((a) => `<button class="flk" data-act="open" data-id="${esc(a.id)}" title="Open ${esc(nameOf(a))}'s chat">${esc(nameOf(a))}</button>`).join('')}</div></div>`;
  if (!UI.rSort) return `<div class="slist">${mergeRepos(rs).map(row).join('')}</div>`;
  return `<div class="slist">${fileGroups(rs).map(({ r, vs }) => `${grpHTML(r)}${mergeRepos(vs).map(row).join('')}`).join('')}</div>`;
}
