// Every block whose body can be resized (CSS resize on its .pb) keeps the height it was dragged to, per block in floss.fbh,
// (read when it changes, as a merged block's id can), so a new resizable block needs nothing more; layoutPaint runs this after any block is added. A collapsed or hidden block measures 0 and is skipped.
import { A } from '../agents.js';
import { flash } from './chats.js';
import { closeDlg, openDlg } from '../dialogs.js';
import { blockOf, dropTab, mergeLay, swapTab, tabsOf, withTabs } from '../fbtabs.js';
import { fxKeyOf, fxSelBtn } from './files.js';
import { fileLinks, fileOf, latest, linkBtn, vfFit } from './floating.js';
import { gst } from './graph.js';
import { foldersOf } from './repos.js';
import { addBlock, setLayout } from '../layout.js';
import { on } from '../router.js';
import { S, UI } from '../state.js';
import { $, I, esc, store } from '../util.js';

export function keepHeights() {
  for (const pb of document.querySelectorAll('#live [data-blk] > .pb')) {
    if (pb.dataset.kh || getComputedStyle(pb).resize === 'none') continue;
    const k = pb.parentElement.dataset.blk; pb.dataset.kh = 1;
    if (UI.fbh[k]) pb.style.height = `${UI.fbh[k]}px`;
    new ResizeObserver(() => { const k = pb.parentElement.dataset.blk, h = pb.offsetHeight; if (!h || h === UI.fbh[k] || !pb.isConnected) return; UI.fbh[k] = h; store.set('floss.fbh', UI.fbh); }).observe(pb);
  }
}
// A file as a block (id "f:" + its id), placed after Chats; it is saved with the layout and re-created once the server's snapshot lists the file.
// It belongs to the workflow it was added in (its layout entry's wf) and shows only there; the rest of the layout is shared.
// Merging it into another file block makes it a tab there (see fbtabs.js); each tab keeps its own iframe, so switching keeps its scroll.
const sec = (k) => $(`#live [data-blk="${CSS.escape(k)}"]`);
export function fileSection(k) {
  $('#live').insertAdjacentHTML('beforeend', `<section class="panel fblk" data-blk="${esc(k)}"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}<span class="fbic"></span><h2 class="ell" style="flex:1"></h2>${fxSelBtn()}${linkBtn()}<button class="ghost" data-act="fbrefresh" title="Refresh: reload it, a visual at its newest version" aria-label="Refresh">${I('refresh')}</button><button class="ghost" data-act="fbmerge" title="Merge into another block: it becomes a tab there" aria-label="Merge into another block">${I('merge')}</button><button class="ghost" data-act="vwin" title="Open in its own window" aria-label="Open in its own window">${I('ext')}</button><button class="ghost" data-act="fbclose" aria-label="Close this block" title="Close this block">×</button></header><div class="vftabs fbtabs" role="tablist" aria-label="Files in this block" hidden></div><div class="pb"></div></section>`);
  fbPaint(k);
}
// Block k gets an iframe per tab (and loses those of tabs that left) and shows tab at, else the one it showed, else its first;
// the header and the block's name follow the tab on show.
export function fbPaint(k, at) {
  const s = sec(k); if (!s) return;
  const tabs = tabsOf(UI.lay.find((p) => p.id === k) || { id: k }), pb = s.querySelector('.pb'), vOf = (x) => fileOf(x) || { title: 'No longer there', ic: 'doc' };
  pb.querySelectorAll('iframe').forEach((f) => { if (!tabs.includes(f.dataset.fid)) f.remove(); });
  for (const x of tabs) if (!pb.querySelector(`iframe[data-fid="${CSS.escape(x)}"]`)) {
    const f = document.createElement('iframe'), v = fileOf(x);
    f.dataset.fid = x; f.title = vOf(x).title; f.onload = () => fileLinks(f); pb.append(f); f.src = v ? v.url : 'about:blank';
  }
  const on = tabs.includes(at) ? at : tabs.includes(s.dataset.at) ? s.dataset.at : tabs[0], v = vOf(on), h = s.querySelector('header');
  s.dataset.at = on; pb.querySelectorAll('iframe').forEach((f) => { f.hidden = f.dataset.fid !== on; });
  s.setAttribute('aria-label', tabs.map((x) => vOf(x).title).join(' · '));
  h.querySelector('.fbic').innerHTML = I(v.ic); h.querySelector('h2').textContent = v.title;
  const fs = h.querySelector('[data-act="fxsel"]'); fs.dataset.file = v.file || ''; fs.hidden = !fxKeyOf(v.file);
  h.querySelector('[data-act="vwin"]').dataset.id = on;
  for (const a of ['fbrefresh', 'fbmerge', 'fbclose']) h.querySelector(`[data-act="${a}"]`).dataset.id = k;
  const st = s.querySelector('.fbtabs'); st.hidden = tabs.length < 2;
  st.innerHTML = tabs.length < 2 ? '' : tabs.map((x) => { const t = vOf(x);
    return `<div class="vftab" role="presentation"><button class="ghost" role="tab" aria-selected="${x === on}" data-act="fbtab" data-id="${esc(x)}" title="${esc(t.title)}">${I(t.ic)}<span class="ell">${esc(t.title)}</span></button><button class="ghost" data-act="fbtabx" data-id="${esc(x)}" aria-label="Close ${esc(t.title)}" title="Close this tab">×</button></div>`; }).join('');
}
// A block renamed (its first tab closed) keeps its section, height and fold under the new id.
function rekey(k, n) {
  const s = sec(k); if (!s || k === n) return;
  s.dataset.blk = n;
  for (const [m, key] of [[UI.fbh, 'floss.fbh'], [UI.coll, 'floss.coll']]) if (k in m) { m[n] = m[k]; delete m[k]; store.set(key, m); }
}
// Close tab fid of block k; its last tab closes the block.
export function fbDropTab(k, fid) {
  const r = dropTab(UI.lay, k, fid);
  if (!r.id) { const s = sec(k); if (s) s.remove(); delete UI.fbh[k]; store.set('floss.fbh', UI.fbh); return setLayout(r.lay); }
  rekey(k, r.id); setLayout(r.lay); fbPaint(r.id);
}
// Saved file blocks of this view get their sections back; tabs whose file is gone leave their block, and a block with none left leaves
// the layout. Before the snapshot nothing is known yet. A workflow's first layout, copied from the one all workflows used to share,
// drops the file blocks and graph copies of other workflows (by their wf, else by the workflow their file or repo belongs to) and is saved as its own.
export function fileSections() {
  if (!S.workflows.length) return;
  const old = UI.layOld, has = (b, x) => fileOf(x) || $(`#live [data-blk="${CSS.escape(b.id)}"] iframe[data-fid="${CSS.escape(x)}"]`);
  const wfOf = (b) => b.wf || (b.id.startsWith('f:') ? fileWf(b.id.slice(2)) : b.id.startsWith('graph~') ? fileWf(`df:${gst(b.id).repo}`) : null);
  let moved = false;
  const lay = UI.lay.filter((b) => !(old && wfOf(b) && wfOf(b) !== UI.wf)).map(({ wf, ...b }) => {
    if (!b.id.startsWith('f:')) return b;
    const all = tabsOf(b), t = all.filter((x) => has(b, x));
    if (t.length === all.length) return b;
    moved = true; if (!t.length) return null;
    const n = withTabs(b, t); rekey(b.id, n.id); return n;
  }).filter(Boolean);
  UI.layOld = false;
  for (const b of lay) if (b.id.startsWith('f:')) { if (sec(b.id)) fbPaint(b.id); else fileSection(b.id); }
  if (old || moved || lay.length !== UI.lay.length) setLayout(lay);
}
// The workflow a file belongs to (only for layouts saved before each workflow had its own): its writer's, the one whose folder holds it, its repo's agent's, or a template's own; null when unknown.
export function fileWf(id) {
  const ag = (a) => (a && a.wf) || null;
  if (id.startsWith('fx:') || id.startsWith('fh:')) { const root = id.slice(3).split('\n')[0], w = S.workflows.find((x) => foldersOf(x).includes(root)); return w ? w.id : null; }
  if (id.startsWith('df:')) { const r = S.repos.find((x) => x.id === id.slice(3).split('\n')[0]); return ag(r && A(r.agent)); }
  const v = S.visuals.find((x) => x.id === id) || S.docs.find((x) => x.id === id), t = !v && (S.templates.find((x) => x.id === id) || S.notes.find((x) => x.id === id));
  return v ? ag(A(v.agent)) : (t && t.wf) || null;
}
// A file already in a block (on its own or as a tab) goes to that block's tab.
export function fileBlock(id, col) {
  if (!fileOf(id)) return;
  let p = blockOf(UI.lay, id);
  if (!p) { p = { id: `f:${id}` }; fileSection(p.id); addBlock(p.id, 'chats', col); }
  fbPaint(p.id, id);
  const b = sec(p.id);
  b.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(b);
}
addEventListener('resize', () => { if (!$('#vf').hidden) vfFit(); });

on('fbclose', (b, id, e) => { delete UI.fbh[id]; store.set('floss.fbh', UI.fbh); return setLayout(UI.lay.filter((p) => p.id !== id)); });
on('fbtab', (b, id, e) => { return fbPaint(b.closest('[data-blk]').dataset.blk, id); });
// Refresh: the tab on show reloads; a visual on an older version than its newest switches to the newest instead.
on('fbrefresh', (b, id, e) => {
  const at = sec(id).dataset.at, v = S.visuals.find((x) => x.id === at), now = v && latest(v);
  if (now && now.id !== at) { const r = swapTab(UI.lay, id, at, now.id); rekey(id, r.id); setLayout(r.lay); return fbPaint(r.id, now.id); }
  const f = sec(id).querySelector(`.pb iframe[data-fid="${CSS.escape(at)}"]`); if (f) f.src = f.src;
});
on('fbtabx', (b, id, e) => { return fbDropTab(b.closest('[data-blk]').dataset.blk, id); });
// Merge: the layout map again, where only the other file blocks can be picked; this block's tabs join the picked one's, which shows the first of them.
on('fbmerge', (b, id, e) => { return openDlg({ kind: 'place', merge: id, title: `“${sec(id).getAttribute('aria-label')}”` }); });
on('fbmergeto', (b, id, e) => {
  const src = UI.dlg.merge, add = tabsOf(UI.lay.find((p) => p.id === src));
  closeDlg(); sec(src).remove(); delete UI.fbh[src]; store.set('floss.fbh', UI.fbh);
  setLayout(mergeLay(UI.lay, src, id)); fbPaint(id, add[0]);
  const s = sec(id); s.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(s);
});
