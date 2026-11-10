import { A, nameOf, rootOf } from '../agents.js';
import { favBtn } from './favs.js';
import { latest, marked, openVisual, toggleMark, versions } from './floating.js';
import { archBtnHTML } from './flow.js';
import { PH } from '../phases.js';
import { render } from '../render.js';
import { on } from '../router.js';
import { S, UI, curPhase, inWf } from '../state.js';
import { I, esc, store, copyText } from '../util.js';

/* ---------- docs, visual, decisions and outcomes: one block each; Docs and Visual list files agents wrote (real), the rest are mocks ---------- */
export const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(t).toLocaleDateString(); };
// One row per visual, at its newest version; a version written some other way (Bash, so no known writer) counts as its other versions' writer's.
const visualRows = () => S.visuals.filter((v) => latest(v) === v).map((v) => v.agent ? v : { ...v, agent: (versions(v).find((x) => x.agent) || v).agent });
// Docs (Markdown) and Visual (companion pages) are the same kind of list: block id -> [all files, show-archived key, its act, noun, empty text, sort key].
// Only files this workflow's agents wrote; one with no known writer (written outside Floss) shows nowhere.
export const FILES = {
  docs: [() => S.docs, 'showDArch', 'showdarch', 'doc', 'When an agent started on this view writes or edits a Markdown doc, such as research notes, a spec or a plan, it lands here, along with docs pinned on other views. Each one opens in a floating panel.', 'dSort'],
  vis: [visualRows, 'showVArch', 'showvarch', 'visual', 'When an agent started on this view explains something with the brainstorming visual companion, the page lands here, along with visuals pinned on other views. Each one opens in a floating panel.', 'vSort'],
};
// A file belongs to the view its main agent was started on (agent.phase, Brainstorm when unset); a view lists its own files plus
// the ones pinned on any view (floss.pins, page-only like archiving).
export const viewOf = (v) => rootOf(A(v.agent)).phase || 0;
export const wfFiles = (blk) => FILES[blk][0]().filter((v) => inWf(A(v.agent)) && (viewOf(v) === curPhase() || marked(UI.pins, v.id))).sort((a, b) => b.t - a.t);
// "By agent" groups files under the main agent of whoever wrote them (sub-agents and forks count as theirs). A group's time is the latest
// of its files and of any message or tool call (not notes like "Stopped with the server") by that agent, its sub-agents, or agents connected
// to them by send_to; groups go most recent first, so new activity anywhere in the family moves its whole group to the top.
export const lastAt = (a) => { for (let i = (a.items || []).length - 1; i >= 0; i--) { const it = a.items[i]; if (it && it.at && it.k !== 'note') return it.at; } return a.created || 0; };
export function famAt(root) {
  const fam = new Set(Object.values(S.agents).filter((a) => rootOf(a) === root).map((a) => a.id));
  for (const l of S.links) { if (fam.has(l.from)) fam.add(l.to); else if (fam.has(l.to)) fam.add(l.from); }
  return Math.max(...[...fam].map((id) => A(id) ? lastAt(A(id)) : 0));
}
export function fileGroups(vs) {
  const g = new Map();
  for (const v of vs) { const r = rootOf(A(v.agent)); if (!g.has(r)) g.set(r, { r, vs: [], t: 0 }); const x = g.get(r); x.vs.push(v); x.t = Math.max(x.t, v.t); }
  for (const x of g.values()) x.t = Math.max(x.t, famAt(x.r));
  return [...g.values()].sort((a, b) => b.t - a.t);
}
export const sortHTML = (k, what = 'files', newest = 'Newest first by modified time') => `<span class="seg" role="group" aria-label="Sort">${[[0, 'Newest', newest], [1, 'By agent', `Grouped by main agent; the group with the latest activity (its ${what}, the agent, its sub-agents or connected agents) goes first`]].map(([n, t, tip]) => `<button data-act="seg" data-k="${k}" data-n="${n}" aria-pressed="${UI[k] === n}" title="${tip}">${t}</button>`).join('')}</span>`;
// Archiving one is cosmetic and page-only, like archiving a flow box; Docs and Visual share floss.varch (ids are unique per file).
// The header of a By agent group: its main agent, a click opens its chat.
export const grpHTML = (r) => `<div class="fgrp">${I('bot')}<button class="flk" data-act="open" data-id="${esc(r.id)}" title="Open ${esc(nameOf(r))}'s chat">${esc(nameOf(r))}</button><span class="ell faint" style="flex:1">${esc(r.title)}</span></div>`;
export const filesArchN = (blk) => wfFiles(blk).filter((v) => marked(UI.varch, v.id)).length;
export function filesHTML(blk) {
  const [, show, act, noun, empty, sort] = FILES[blk], all = wfFiles(blk), vs = all.filter((v) => UI[show] || !marked(UI.varch, v.id));
  if (!all.length) return `<div class="empty">${empty}</div>`;
  if (!vs.length) return `<div class="empty">Every ${noun} here is archived. <button data-act="${act}">Show archived</button></div>`;
  const row = (v) => { const pin = marked(UI.pins, v.id), arch = marked(UI.varch, v.id), n = blk === 'vis' ? versions(v).length : 1; return `<div class="vrow${arch ? ' arch' : ''}" draggable="true" data-ref="${esc(v.file)}"><div class="row"><b class="ell" style="flex:1">${esc(v.title)}</b><button data-act="vopen" data-id="${v.id}">Open</button><button data-act="vblock" data-id="${v.id}" title="Show it in the layout as a block of its own, until you close it">Add as block</button>${favBtn(v.id, blk === 'docs' ? 'doc' : 'vis', v.title)}<button class="pin" data-act="pin" data-id="${v.id}" aria-pressed="${pin}" aria-label="${pin ? 'Unpin' : 'Pin'}" title="${pin ? 'Unpin: show it only on the view it was made on' : 'Pin: also show it on the other views'}">${I('pin')}<span class="bl">${pin ? 'Pinned' : 'Pin'}</span></button>${blk === 'vis' ? `<button class="ghost" data-act="tplsave" data-id="${v.id}" title="Save as a visual template, to build later visuals from" aria-label="Save as template">${I('tpl')}</button>` : ''}${archBtnHTML('varch', v.id, arch, `Archive: hide this ${noun}`)}<button class="ghost" data-act="vwin" data-id="${v.id}" title="Open in its own window" aria-label="Open in its own window">${I('ext')}</button></div>
    <div class="row faint" style="font-size:11px"><span class="mono ell" style="flex:1" title="${esc(v.root + '/' + v.path)}">${esc(v.path.split('/').pop())}</span>${n > 1 ? `<button class="flk" data-act="vvers" data-id="${v.id}" title="Open it and pick one of its ${n} versions">${n} versions</button>` : ''}${viewOf(v) !== curPhase() ? `<span>Pinned from ${PH[viewOf(v)].n}</span>` : ''}<span title="${esc(new Date(v.t).toLocaleString())}">${ago(v.t)}</span></div>${visBy(v)}</div>`; };
  if (!UI[sort]) return `<div class="slist">${vs.map(row).join('')}</div>`;
  return `<div class="slist">${fileGroups(vs).map(({ r, vs }) => `${grpHTML(r)}${vs.map(row).join('')}`).join('')}</div>`;
}
// The agent that wrote it, from its Write or Edit; a click opens its chat.
export function visBy(v) {
  const a = A(v.agent);
  return `<div class="row faint" style="font-size:11px">by <button class="flk" data-act="open" data-id="${esc(a.id)}" title="Open ${esc(nameOf(a))}'s chat">${esc(nameOf(a))}</button><span class="ell" style="flex:1">${esc(a.title)}</span></div>`;
}

on('varch', (b, id, e) => { toggleMark(UI.varch, id); store.set('floss.varch', UI.varch); return render(true); });
on('showvarch', (b, id, e) => { UI.showVArch = !UI.showVArch; store.set('floss.showVArch', UI.showVArch); return render(true); });
on('showdarch', (b, id, e) => { UI.showDArch = !UI.showDArch; store.set('floss.showDArch', UI.showDArch); return render(true); });
// A path to a doc or visual an agent wrote opens as that doc or visual (its versions, pin and archive); any other file opens as a file.
const wrote = (full) => [...S.docs, ...S.visuals].find((v) => `${v.root}/${v.path}` === full)?.id;
on('plink', (b, id, e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); return openVisual(wrote(b.dataset.ref) || id); });
on('pcopy', (b, id, e) => { return copyText(b, b.dataset.path); });
