// Showing another workflow: nothing of the one left stays on screen. The floating panel closes, an unsent "New agent" (its
// task, images and templates) waits for that workflow, its own layout loads, and the graphs read this one's repos.
import { byAge, owned } from './agents.js';
import { setChatH } from './blocks/chats.js';
import { FX } from './blocks/files.js';
import { closeVisual } from './blocks/floating.js';
import { GS, gKey, graphLoad } from './blocks/graph.js';
import { TK } from './blocks/tasks.js';
import { addDirs, closeDlg, dirsHTML, openDlg, pickDirs, post } from './dialogs.js';
import { PH, phasesPaint } from './phases.js';
import { render } from './render.js';
import { on } from './router.js';
import { S, UI } from './state.js';
import { $, esc, store } from './util.js';

export function switchWf(id) {
  if (id === UI.wf) return;
  const stash = UI.newBy ||= {}, keep = { newChat: UI.newChat, draft: UI.drafts.new, atts: UI.atts.new, tpl: UI.tpl.new }, back = stash[id] || {};
  stash[UI.wf] = keep; delete stash[id];
  UI.newChat = back.newChat || null; UI.drafts.new = back.draft; UI.atts.new = back.atts; UI.tpl.new = back.tpl;
  (TK.openBy ||= {})[UI.wf] = TK.open;
  UI.wf = id; store.set('floss.wf', id);
  closeVisual(); wfLook(); render(true); phasesPaint(); graphLoad();
}
// The selected workflow's own look (PER_WF): folds, heights, widths, sorts, archived toggles, chat columns and height, opened folders,
// the graphs' repos, and which task outputs are open.
export function wfLook() {
  for (const [k, d] of Object.entries({ coll: {}, cColl: {}, chatH: 480, cols: 0, cSort: 0, dSort: 0, fSort: 0, rSort: 0, vSort: 0, showArch: false, showDArch: false, showVArch: false, fbh: {}, lw: {} })) UI[k] = store.get(`floss.${k}`, d);
  FX.open = store.get('floss.fx', {});
  TK.open = (TK.openBy ||= {})[UI.wf] ||= {}; TK.edit = false;
  for (const [k, G] of Object.entries(GS)) Object.assign(G, { repo: store.get(gKey(k), ''), data: null, err: '', sel: null, det: {}, diff: {}, n: 300, opts: '' });
  for (const pb of document.querySelectorAll('#live [data-blk] > .pb[data-kh]')) pb.style.height = UI.fbh[pb.parentElement.dataset.blk] ? `${UI.fbh[pb.parentElement.dataset.blk]}px` : '';
  setChatH(UI.chatH);
}

/* ---------- workflows: each one holds its own agents, chats and phase views ---------- */
export function wfsHTML() {
  const rows = [...S.workflows].sort(byAge).map((w) => {
    const ag = Object.values(S.agents).filter((a) => a.wf === w.id), n = ag.filter(owned).length, work = ag.filter((a) => a.status === 'working').length;
    return `<button class="wf${w.id === UI.wf ? ' on' : ''}" data-act="wf" data-id="${w.id}" aria-current="${w.id === UI.wf ? 'page' : 'false'}" style="--wf-h:${w.hue ?? 195}">${work ? '<span class="fst working" title="Working"></span>' : '<span class="sw" aria-hidden="true"></span>'}<b class="ell">${esc(w.name)}</b><small>${n} agent${n === 1 ? '' : 's'}${work ? ` · ${work} working` : ''} · ${(PH[w.phase] || PH[0]).n}</small></button>${w.id === UI.wf ? '<button class="ghost" data-act="wfrename" aria-label="Edit this workflow">Edit</button>' : ''}`;
  }).join('');
  return `${rows}<button data-act="wfnew">New workflow</button>`;
}

on('wf', (b, id, e) => { return switchWf(id); });
on('wfnew', (b, id, e) => { return openDlg({ kind: 'wf', dirs: [] }); });
on('wfdel', (b, id, e) => { UI.dlg.confirm = true; return openDlg(UI.dlg); });
on('wfdelno', (b, id, e) => { UI.dlg.confirm = false; return openDlg(UI.dlg); });
on('wfdelok', (b, id, e) => { return post(`/api/workflows/${UI.wf}`, {}, 'DELETE').then(closeDlg, (er) => { UI.dlg.err = er.message; openDlg(UI.dlg); }); });
on('wfrename', (b, id, e) => { { const w = S.workflows.find((x) => x.id === UI.wf); return openDlg({ kind: 'wfname', dirs: [...((w && w.dirs) || [])] }); } });
on('dirpick', (b, id, e) => { return pickDirs(b); });
on('diradd', (b, id, e) => { { const i = $('#dlg [data-dirin]'); addDirs([i.value.trim()]); i.value = ''; return i.focus(); } });
on('dirdel', (b, id, e) => { UI.dlg.dirs.splice(+b.dataset.i, 1); $('#dirlist').innerHTML = dirsHTML(UI.dlg); return; });
