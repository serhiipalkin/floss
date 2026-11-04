// Every block whose body can be resized (CSS resize on its .pb) keeps the height it was dragged to, per block in floss.fbh,
// so a new resizable block needs nothing more; layoutPaint runs this after any block is added. A collapsed or hidden block measures 0 and is skipped.
import { A } from '../agents.js';
import { flash } from './chats.js';
import { fileLinks, fileOf, linkBtn, vfFit } from './floating.js';
import { gst } from './graph.js';
import { foldersOf } from './repos.js';
import { setLayout } from '../layout.js';
import { on } from '../router.js';
import { collPaint } from '../side.js';
import { S, UI } from '../state.js';
import { $, I, esc, store } from '../util.js';

export function keepHeights() {
  for (const pb of document.querySelectorAll('#live [data-blk] > .pb')) {
    if (pb.dataset.kh || getComputedStyle(pb).resize === 'none') continue;
    const k = pb.parentElement.dataset.blk; pb.dataset.kh = 1;
    if (UI.fbh[k]) pb.style.height = `${UI.fbh[k]}px`;
    new ResizeObserver(() => { const h = pb.offsetHeight; if (!h || h === UI.fbh[k] || !pb.isConnected) return; UI.fbh[k] = h; store.set('floss.fbh', UI.fbh); }).observe(pb);
  }
}
// A file as a block (id "f:" + its id), placed after Chats; it is saved with the layout and re-created once the server's snapshot lists the file.
// It belongs to the workflow it was added in (its layout entry's wf) and shows only there; the rest of the layout is shared.
export function fileSection(k, id, v) {
  $('#live').insertAdjacentHTML('beforeend', `<section class="panel fblk" data-blk="${esc(k)}" aria-label="${esc(v.title)}"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}${I(v.ic)}<h2 class="ell" style="flex:1">${esc(v.title)}</h2>${linkBtn()}<button class="ghost" data-act="vwin" data-id="${esc(id)}" title="Open in its own window" aria-label="Open in its own window">${I('ext')}</button><button class="ghost" data-act="fbclose" data-id="${esc(k)}" aria-label="Close this block" title="Close this block">×</button></header><div class="pb"><iframe title="${esc(v.title)}" src="${esc(v.url)}"></iframe></div></section>`);
  const f = $('#live').lastElementChild.querySelector('iframe'); f.onload = () => fileLinks(f);
}
// Saved file blocks of this view get their sections back; ones whose file is gone leave its layout. Before the snapshot nothing is known yet.
// A workflow's first layout, copied from the one all workflows used to share, drops the file blocks and graph copies of other workflows
// (by their wf, else by the workflow their file or repo belongs to) and is saved as its own.
export function fileSections() {
  if (!S.workflows.length) return;
  const has = (k) => $(`#live [data-blk="${CSS.escape(k)}"]`), old = UI.layOld;
  const wfOf = (b) => b.wf || (b.id.startsWith('f:') ? fileWf(b.id.slice(2)) : b.id.startsWith('graph~') ? fileWf(`df:${gst(b.id).repo}`) : null);
  const lay = UI.lay.filter((b) => (!b.id.startsWith('f:') || has(b.id) || fileOf(b.id.slice(2))) && !(old && wfOf(b) && wfOf(b) !== UI.wf)).map(({ wf, ...b }) => b);
  UI.layOld = false;
  for (const b of lay) if (b.id.startsWith('f:') && !has(b.id)) fileSection(b.id, b.id.slice(2), fileOf(b.id.slice(2)));
  if (old || lay.length !== UI.lay.length) setLayout(lay);
}
// The workflow a file belongs to (only for layouts saved before each workflow had its own): its writer's, the one whose folder holds it, its repo's agent's, or a template's own; null when unknown.
export function fileWf(id) {
  const ag = (a) => (a && a.wf) || null;
  if (id.startsWith('fx:')) { const root = id.slice(3).split('\n')[0], w = S.workflows.find((x) => foldersOf(x).includes(root)); return w ? w.id : null; }
  if (id.startsWith('df:')) { const r = S.repos.find((x) => x.id === id.slice(3).split('\n')[0]); return ag(r && A(r.agent)); }
  const v = S.visuals.find((x) => x.id === id) || S.docs.find((x) => x.id === id), t = !v && (S.templates.find((x) => x.id === id) || S.notes.find((x) => x.id === id));
  return v ? ag(A(v.agent)) : (t && t.wf) || null;
}
export function fileBlock(id) {
  const k = `f:${id}`, v = fileOf(id);
  if (!v) return;
  if (!UI.lay.some((p) => p.id === k)) {
    fileSection(k, id, v);
    const at = UI.lay.findIndex((p) => p.id === 'chats'), lay = UI.lay.slice();
    lay.splice(at + 1, 0, { id: k, col: at < 0 ? 0 : UI.lay[at].col });
    setLayout(lay); collPaint();
  }
  const b = $(`#live [data-blk="${CSS.escape(k)}"]`);
  b.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(b);
}
addEventListener('resize', () => { if (!$('#vf').hidden) vfFit(); });

on('fbclose', (b, id, e) => { delete UI.fbh[id]; store.set('floss.fbh', UI.fbh); return setLayout(UI.lay.filter((p) => p.id !== id)); });
