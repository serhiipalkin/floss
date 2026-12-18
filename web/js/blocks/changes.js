// Changed files: the uncommitted changes (git status) of this workflow's checkouts (the Where agents work rows), one row per file with
// every agent of the workflow that changed it with Write, Edit or MultiEdit; a file none of them did (Bash, someone else) shows with
// no agent. Grouped (floss.cSort) by checkout, by agent (a row per file and agent) or by folder (a checkout's directory), newest
// group first. A click on a group's header folds it (floss.cColl, per grouping); Collapse all folds every group of the grouping.
import { A, nameOf } from '../agents.js';
import { ago } from './docs.js';
import { archUp, base, repoRows, s_ } from './repos.js';
import { render } from '../render.js';
import { on } from '../router.js';
import { S, UI, inWf } from '../state.js';
import { I, AI, esc, store } from '../util.js';

export const chgRows = () => {
  const ids = new Set(repoRows().map((r) => r.id)), ok = (id) => id && inWf(A(id)) && !archUp(A(id));
  return S.changes.filter((c) => c.repo && ids.has(c.repo.id) && !(UI.noSp && AI.test(c.file))).map((c) => ok(c.agent) ? c : { ...c, agent: null, n: 0 });
};
export const chgDir = (c) => { const i = c.path.lastIndexOf('/'); return i < 0 ? '' : c.path.slice(0, i); };
export const CHG_ST = { M: ['Modified', 'var(--warn)'], U: ['Untracked: new, not in git yet', 'var(--ok)'], A: ['Added', 'var(--ok)'], D: ['Deleted', 'var(--bad)'], R: ['Renamed', 'var(--warn)'], C: ['Copied', 'var(--ok)'], T: ['Type changed', 'var(--warn)'] };
export const CHG = { keys: [] }; // the current grouping's group keys, for Collapse all
export const chgAllColl = () => CHG.keys.length > 0 && CHG.keys.every((k) => UI.cColl[k]);
export function chgHTML() {
  const rs = chgRows(), by = UI.cSort;
  if (!rs.length) return `<div class="empty">Uncommitted changes in the repositories this workflow's agents work in land here, with the agent that made each one, newest first.</div>`;
  const g = new Map();
  for (const c of rs) {
    const gk = by === 1 ? c.agent || '' : `${c.repo.top}\n${by === 2 ? chgDir(c) : ''}`;
    if (!g.has(gk)) g.set(gk, { k: gk, repo: c.repo, agent: c.agent, dir: chgDir(c), t: 0, files: new Map() });
    const x = g.get(gk), f = x.files.get(c.file);
    x.t = Math.max(x.t, c.t);
    if (!f) x.files.set(c.file, { ...c, agents: c.agent ? [c.agent] : [] }); else { f.n += c.n; f.t = Math.max(f.t, c.t); if (c.agent && !f.agents.includes(c.agent)) f.agents.push(c.agent); }
  }
  const nf = (n) => `<span class="faint" style="font-size:11px">${n} file${s_(n)}</span>`;
  const grp = ({ ck }) => { const o = !UI.cColl[ck]; return `<div class="fgrp" data-act="cgrp" data-id="${esc(ck)}"><button class="fxc" data-act="cgrp" data-id="${esc(ck)}" aria-expanded="${o}" aria-label="${o ? 'Collapse' : 'Expand'} this group" title="${o ? 'Collapse' : 'Expand'}">${I('tri')}</button>`; };
  const repoHead = (x, n) => { const { repo, dir } = x; return `${grp(x)}${I(repo.wt ? 'branch' : 'folder')}<b class="ell" style="flex:1" title="${esc(by === 2 && dir ? `${repo.top}/${dir}` : repo.top)}">${esc(base(repo.top)) + (by === 2 && dir ? `<span class="faint"> / ${esc(dir)}</span>` : '')}</b><span class="mono faint ell" style="font-size:11px;max-width:40%" title="Branch">${esc(repo.branch)}</span>${nf(n)}</div>`; };
  const agentHead = (x, n) => { const a = A(x.agent); return `${grp(x)}${I('bot')}<b class="ell" style="flex:1">${a ? `<button class="flk" data-act="open" data-id="${esc(a.id)}" title="Open ${esc(nameOf(a))}'s chat">${esc(nameOf(a))}</button>` : '<span title="Changed outside an agent\'s Write or Edit: through Bash, or by someone else">No agent</span>'}</b>${nf(n)}</div>`; };
  // The path shown: from the group down (by folder only the name; by agent with its repository in front).
  const shown = (f) => by === 2 ? base(f.path) : by === 1 ? `${base(f.repo.top)}/${f.path}` : f.path;
  const stTag = (st) => { const [t, c] = CHG_ST[st] || CHG_ST.M; return `<span class="mono" style="flex:none;width:12px;font-weight:700;font-size:11px;color:${c}" title="${t}">${st}</span>`; };
  const who = (f) => f.agents.length ? `by ${f.agents.map((id) => A(id)).filter(Boolean).map((a) => `<button class="flk" data-act="open" data-id="${esc(a.id)}" title="Open ${esc(nameOf(a))}'s chat">${esc(nameOf(a))}</button>`).join('')}` : '<span title="Changed outside an agent\'s Write or Edit: through Bash, or by someone else">No agent</span>';
  const row = (f) => `<div class="vrow"><div class="row">${stTag(f.st)}<span class="mono ell" style="flex:1;font-size:12px" title="${esc(f.file)}">${esc(shown(f))}</span><button data-act="vopen" data-id="${esc(`df:${f.repo.id}\n${f.path}`)}" title="Show what changed in this file, side by side">Diff</button>${!f.gone && f.root ? `<button data-act="vopen" data-id="${esc(`fx:${f.root}\n${f.rpath}`)}" title="Show this file">Open</button>` : ''}</div>
    <div class="row faint" style="font-size:11px;flex-wrap:wrap;gap:4px">${by === 1 ? `<span class="mono ell" title="Branch">${esc(f.repo.branch)}</span>` : who(f)}<span style="flex:1"></span>${f.t ? `<span title="${esc(new Date(f.t).toLocaleString())}">${f.n ? `${f.n} change${s_(f.n)} · ` : ''}${ago(f.t)}</span>` : ''}</div></div>`;
  const gs = [...g.values()].sort((a, b) => by === 1 && !a.agent !== !b.agent ? !a.agent - !b.agent : b.t - a.t);
  CHG.keys = gs.map((x) => (x.ck = `${by}\n${x.k}`));
  return `<div class="slist">${gs.map((x) => { const fs = [...x.files.values()].sort((a, b) => b.t - a.t); return (by === 1 ? agentHead : repoHead)(x, fs.length) + (UI.cColl[x.ck] ? '' : fs.map(row).join('')); }).join('')}</div>`;
}
export const chgSortHTML = () => `<span class="row" style="gap:4px"><button class="ghost farch" data-act="nosp" aria-pressed="${UI.noSp}" title="Hide files that belong to AI tools: superpowers, .claude and similar agent folders, CLAUDE.md, AGENTS.md">Hide AI files</button>${CHG.keys.length ? `<button class="ghost" data-act="call" title="${chgAllColl() ? 'Expand every group' : 'Collapse every group'}">${chgAllColl() ? 'Expand all' : 'Collapse all'}</button>` : ''}<span class="seg" role="group" aria-label="Group">${[[0, 'By repo', 'Grouped by git repository or worktree'], [1, 'By agent', 'Grouped by the agent that changed them'], [2, 'By folder', 'Grouped by the folder they are in, within each repository']].map(([n, t, tip]) => `<button data-act="seg" data-k="cSort" data-n="${n}" aria-pressed="${UI.cSort === n}" title="${tip}">${t}</button>`).join('')}</span></span>`;
export const chgN = () => new Set(chgRows().map((c) => c.file)).size;

on('cgrp', (b, id, e) => { if (UI.cColl[id]) delete UI.cColl[id]; else UI.cColl[id] = 1; store.set('floss.cColl', UI.cColl); return render(true); });
on('nosp', () => { UI.noSp = !UI.noSp; store.set('floss.noSp', UI.noSp); return render(true); });
on('call', (b, id, e) => { { const c = !chgAllColl(); for (const k of CHG.keys) if (c) UI.cColl[k] = 1; else delete UI.cColl[k]; store.set('floss.cColl', UI.cColl); return render(true); } });
