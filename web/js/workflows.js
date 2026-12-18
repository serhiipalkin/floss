// Showing another workflow: nothing of the one left stays on screen. The floating panel shows that workflow's own (tabs, place, size), an unsent "New agent" (its
// task, images and templates) waits for that workflow, its own layout loads, and the graphs read this one's repos.
import { byAge, lastAt } from './agents.js';
import { archSorted } from './archsel.js';
import { setChatH } from './blocks/chats.js';
import { archToggleHTML } from './blocks/flow.js';
import { FXS, fxKey } from './blocks/files.js';
import { swapPanel } from './blocks/floating.js';
import { GS, gKey, gdate, graphLoad } from './blocks/graph.js';
import { TK } from './blocks/tasks.js';
import { addDirs, closeDlg, dirsHTML, dlgSay, openDlg, pickDirs, post, sameDirs } from './dialogs.js';
import { phasesPaint } from './phases.js';
import { applyIfNew, resetToProject, saveToProject } from './projlayout.js';
import { render } from './render.js';
import { on } from './router.js';
import { S, UI, curWf, drag, projOf } from './state.js';
import { becameArchived, byProjOrder, byWfOrder, fullOrder, nextWf, pickInProject, running, shown } from './tabs.js';
import { $, esc, isMac, store } from './util.js';

export function switchWf(id) {
  if (id === UI.wf) return;
  keepWfScroll(UI.wf);
  const stash = UI.newBy ||= {}, keep = { newChat: UI.newChat, draft: UI.drafts.new, atts: UI.atts.new, tpl: UI.tpl.new }, back = stash[id] || {};
  stash[UI.wf] = keep; delete stash[id];
  UI.newChat = back.newChat || null; UI.drafts.new = back.draft; UI.atts.new = back.atts; UI.tpl.new = back.tpl;
  (TK.openBy ||= {})[UI.wf] = TK.open;
  remember(UI.wf);
  const prev = UI.wf;
  UI.wf = id; store.set('floss.wf', id); remember(id);
  applyIfNew(id); // a workflow opened for the first time starts from its project's layout
  swapPanel(prev, id); wfLook(); render(true); phasesPaint(); graphLoad(); backWfScroll(id);
}
// Each workflow's page scroll and its blocks' scrolls, kept in memory for this page (a chat's own scroll is kept per chat, in render.js).
const wfScroll = {};
const scrollers = (blk) => [...blk.querySelectorAll('*')].filter((el) => !el.dataset.conv && el.clientHeight && el.scrollHeight > el.clientHeight);
function keepWfScroll(id) {
  if (!id) return;
  wfScroll[id] = { win: window.scrollY, blocks: [...document.querySelectorAll('#live [data-blk]')].flatMap((b) => scrollers(b).map((el, i) => [`${b.dataset.blk}#${i}`, el.scrollTop])) };
}
// A workflow not shown since the page loaded starts at the top.
function backWfScroll(id) {
  const s = wfScroll[id];
  window.scrollTo(0, s ? s.win : 0);
  if (!s) return;
  const at = new Map(s.blocks);
  document.querySelectorAll('#live [data-blk]').forEach((b) => scrollers(b).forEach((el, i) => { const t = at.get(`${b.dataset.blk}#${i}`); if (t !== undefined) el.scrollTop = t; }));
}
// The selected workflow's own look (PER_WF): folds, heights, widths, sorts, archived toggles, chat columns and height, opened folders,
// the graphs' repos, and which task outputs are open.
export function wfLook() {
  for (const [k, d] of Object.entries({ coll: {}, cColl: {}, chatH: 480, cols: 0, cSort: 0, noSp: false, noSpD: false, dSort: 0, fSort: 0, rSort: 0, vSort: 0, showArch: false, showDArch: false, showVArch: false, fbh: {}, lw: {} })) UI[k] = store.get(`floss.${k}`, d);
  for (const [k, F] of Object.entries(FXS)) Object.assign(F, { open: store.get(fxKey(k), {}), sel: '', key: '', q: '', reveal: '' });
  TK.open = (TK.openBy ||= {})[UI.wf] ||= {}; TK.edit = false;
  for (const [k, G] of Object.entries(GS)) Object.assign(G, { repo: store.get(gKey(k), ''), data: null, err: '', sel: null, det: {}, diff: {}, n: 300, opts: '' });
  for (const pb of document.querySelectorAll('#live [data-blk] > .pb[data-kh]')) pb.style.height = UI.fbh[pb.parentElement.dataset.blk] ? `${UI.fbh[pb.parentElement.dataset.blk]}px` : '';
  setChatH(UI.chatH);
}

// The last workflow open in each project (floss.pwf, one map for the page): picking the project again opens it.
function remember(id) {
  const p = projOf(id);
  if (p) store.set('floss.pwf', { ...store.get('floss.pwf', {}), [p.id]: id });
}

/* ---------- projects: each one groups workflows that share folders and a layout ---------- */
// The tabs in their on-screen order, archived ones only while shown (the selected one always); Alt+1–9 and Alt+Shift+1–9 count along these.
const projList = () => shown(S.projects, UI.showProjArch, (projOf(UI.wf) || {}).id).sort(byProjOrder);
const wfList = () => { const pid = (curWf() || {}).project; return shown(S.workflows.filter((w) => w.project === pid), UI.showWfArch, UI.wf).sort(byWfOrder); };
const unarchBtn = (act, id) => `<button class="ghost" data-act="${act}" data-id="${id}">Unarchive</button>`;
const keyHint = (shift, i) => (i < 9 ? ` title="${isMac ? `⌥${shift ? '⇧' : ''}` : `Alt+${shift ? 'Shift+' : ''}`}${i + 1}"` : '');
// The open tab has no Edit button beside it (switching tabs would shift the row): clicking it again opens its Edit dialog.
const editHint = (what) => ` title="Edit this ${what}"`;
function projsHTML() {
  const cur = projOf(UI.wf);
  return projList().map((p, i) => {
    const n = S.workflows.filter((w) => w.project === p.id).length, on = p === cur;
    // A project with no workflows has nothing to open: its chip opens the project's Edit dialog, where a workflow can be added.
    return `<button class="proj${on ? ' on' : ''}${p.archived ? ' arch' : ''}" draggable="true" data-act="${n && !on ? 'proj' : 'projedit'}" data-id="${p.id}" aria-current="${on}"${on ? editHint('project') : n ? keyHint(true, i) : ' title="No workflows yet: edit the project to add one"'}><b class="ell">${esc(p.name)}</b></button>${on && p.archived ? unarchBtn('projunarch', p.id) : ''}`;
  }).join('');
}
// Show archived at the end of a row, only while that row has archived tabs.
const archRowHTML = (n, on, act) => (n ? archToggleHTML(n, on, act) : '');

/* ---------- workflows: each one holds its own agents, chats and phase views ---------- */
export function wfsHTML() {
  const rows = wfList().map((w, i) => {
    const work = Object.values(S.agents).some((a) => a.wf === w.id && a.status === 'working');
    return `<button class="wf${w.id === UI.wf ? ' on' : ''}${w.archived ? ' arch' : ''}" draggable="true" data-act="${w.id === UI.wf ? 'wfrename' : 'wf'}" data-id="${w.id}" aria-current="${w.id === UI.wf ? 'page' : 'false'}"${w.id === UI.wf ? editHint('workflow') : keyHint(false, i)} style="--wf-h:${w.hue ?? 195}">${work ? '<span class="fst working" title="Working"></span>' : '<span class="sw" aria-hidden="true"></span>'}<b class="ell">${esc(w.name)}</b></button>${w.id === UI.wf && w.archived ? unarchBtn('wfunarch', w.id) : ''}`;
  }).join('');
  const pid = (curWf() || {}).project, nw = S.workflows.filter((w) => w.project === pid && w.archived).length, np = S.projects.filter((p) => p.archived).length;
  return `<div class="projs" id="projs" role="group" aria-label="Projects">${projsHTML()}<button class="ghost" data-act="projnew">New project</button>${archRowHTML(np, UI.showProjArch, 'showprojarch')}</div><div class="wfrow" role="group" aria-label="Workflows of this project">${rows}<button class="ghost" data-act="wfnew">New workflow</button>${wfArchHTML(nw)}</div>`;
}
// The workflows row's Show archived: the button shows them all in the row, its menu does that too (All) or lists them to unarchive some (Select…).
function wfArchHTML(n) {
  if (!n) { UI.wfArchMenu = false; return ''; } // the last one unarchived: the menu does not come back open with the next
  const on = UI.showWfArch, open = UI.wfArchMenu;
  return `<span class="farchsp">${archToggleHTML(n, on, 'showwfarch')}<button class="farch pinm" data-act="wfarchmenu" aria-pressed="${on}" aria-haspopup="menu" aria-expanded="${!!open}" aria-label="Which archived workflows" title="Show all archived workflows, or pick some to unarchive">▾</button>${open ? `<div class="fbm wfam" role="menu" aria-label="Archived workflows">
    <button role="menuitemcheckbox" aria-checked="${on}" data-act="showwfarch"><span class="fbck">${on ? '✓' : ''}</span>All</button>
    <button role="menuitem" data-act="wfarchsel"><span class="fbck"></span>Select…</button></div>` : ''}</span>`;
}
const closeWfArchMenu = () => { UI.wfArchMenu = false; render(true); };

/* ---------- the Select… dialog: this project's archived workflows, sorted by a column, some picked to unarchive ---------- */
// Modified is the last message or tool call of any of its agents, else when the workflow was made.
const wfModified = (w) => { const ts = Object.values(S.agents).filter((a) => a.wf === w.id).map(lastAt); return ts.length ? Math.max(...ts) : w.created || 0; };
const archOf = () => { const pid = (curWf() || {}).project; return S.workflows.filter((w) => w.project === pid && w.archived); };
const unarchLabel = (n) => (n ? `Unarchive ${n}` : 'Unarchive selected');
export function archSelHTML(d) {
  const list = archOf(), { by, dir } = UI.archSort;
  d.sel = d.sel.filter((id) => list.some((w) => w.id === id)); // unarchived or deleted meanwhile
  const col = (k, l) => `<th scope="col"${k === by ? ` aria-sort="${dir > 0 ? 'ascending' : 'descending'}"` : ''}><button class="archsb" data-act="archsort" data-s="${k}">${l}<span aria-hidden="true">${k === by ? (dir > 0 ? '▲' : '▼') : ''}</span></button></th>`;
  const row = (w) => `<tr><td><input type="checkbox" data-archsel="${w.id}" aria-label="${esc(w.name)}"${d.sel.includes(w.id) ? ' checked' : ''}></td><td class="archn">${esc(w.name)}</td>
    <td class="archd">${w.description ? esc(w.description) : '<span class="faint">No description yet</span>'}</td><td class="archw">${gdate(w.created)}</td><td class="archw">${gdate(wfModified(w))}</td></tr>`;
  const err = d.err ? `<div class="err">${esc(d.err)}</div>` : '';
  if (!list.length) return `<h2>Archived workflows</h2><p>No archived workflows in this project.</p>${err}<div class="acts"><button data-act="dlgx">Close</button></div>`;
  return `<h2>Archived workflows</h2><p>Pick the ones to bring back to the row. The others stay archived.</p>
    <div class="archtw"><table class="archt"><thead><tr><th scope="col" aria-label="Select"></th>${col('name', 'Name')}<th scope="col">Description</th>${col('created', 'Created')}${col('modified', 'Modified')}</tr></thead>
    <tbody>${archSorted(list, by, dir, wfModified).map(row).join('')}</tbody></table></div>
    ${err}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="archunarch"${d.sel.length && !d.busy ? '' : ' disabled'}>${unarchLabel(d.sel.length)}</button></div>`;
}
// A patch or a sort re-draws the dialog: the list keeps its scroll and focus stays on the same checkbox, sort button, Cancel or Unarchive.
const archFocusKey = (f) => (!f || !f.dataset ? '' : f.dataset.archsel ? `[data-archsel="${f.dataset.archsel}"]` : f.dataset.s ? `[data-act="archsort"][data-s="${f.dataset.s}"]`
  : f.closest('#dlg .acts') && f.dataset.act ? `.acts [data-act="${f.dataset.act}"]` : '');
export function archSelRedraw() {
  const s = $('#dlg .archtw'), top = s ? s.scrollTop : 0, key = archFocusKey(document.activeElement);
  openDlg(UI.dlg);
  const t = $('#dlg .archtw'); if (t) t.scrollTop = top;
  const g = key && $(`#dlg ${key}`); if (g) g.focus();
}

// A project opens at the workflow last open in it that is not archived; with only archived ones, at one of those, so they can be unarchived.
function openProj(id) {
  const last = store.get('floss.pwf', {}), wf = pickInProject(S.workflows, id, last) || pickInProject(S.workflows, id, last, true);
  if (wf) switchWf(wf);
}
// The workflow to show when the remembered one is gone: the first one not archived, else the oldest.
export const firstWf = () => nextWf(S.workflows, S.projects, null, store.get('floss.pwf', {})) || [...S.workflows].sort(byAge)[0].id;
// After a patch archived the selected workflow or its project (here or elsewhere) while its row hides archived tabs, show another one.
// Only the change counts: a reload or a click on an archived tab keeps it.
export function leaveArchived(prevWfs, prevProjs) {
  const w = curWf(), p = projOf(UI.wf);
  if (!w) return;
  const wGone = becameArchived(prevWfs.find((x) => x.id === w.id), w) && !UI.showWfArch;
  const pGone = p && becameArchived(prevProjs.find((x) => x.id === p.id), p) && !UI.showProjArch;
  if (!wGone && !pGone) return;
  const id = nextWf(S.workflows, S.projects, w.id, store.get('floss.pwf', {}));
  if (id) switchWf(id);
}
on('proj', (b, id, e) => { return openProj(id); });
// Alt+1–9 shows the Nth workflow of this project, Alt+Shift+1–9 the Nth project (by e.code: on a Mac, Option changes the key typed).
document.addEventListener('keydown', (e) => {
  const n = /^Digit([1-9])$/.exec(e.code);
  if (!n || !e.altKey || e.metaKey || e.ctrlKey || e.isComposing || UI.dlg) return;
  const x = (e.shiftKey ? projList() : wfList())[n[1] - 1];
  e.preventDefault();
  if (x) e.shiftKey ? openProj(x.id) : switchWf(x.id);
});

on('wf', (b, id, e) => { return switchWf(id); });

// Drag a project or workflow tab onto another in its row to put it before (left half) or after (right half) that tab. The server
// gets the whole row, archived tabs hidden here included, each kept behind the tab it followed; the next broadcast repaints the order.
const tabAt = (e) => { const t = drag.tab && e.target.closest && e.target.closest(`#wfs .${drag.tab.row}[data-id]`); return t && t.dataset.id !== drag.tab.id ? t : null; };
const afterHalf = (t, e) => { const r = t.getBoundingClientRect(); return e.clientX > r.left + r.width / 2; };
const unmark = () => document.querySelectorAll('#wfs .dropl, #wfs .dropr, #wfs .dragging').forEach((x) => x.classList.remove('dropl', 'dropr', 'dragging'));
document.addEventListener('dragstart', (e) => {
  const t = e.target.closest && e.target.closest('#wfs .proj[data-id], #wfs .wf[data-id]');
  if (!t) return;
  drag.tab = { row: t.classList.contains('proj') ? 'proj' : 'wf', id: t.dataset.id };
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', t.dataset.id); // Firefox starts no drag without data
  t.classList.add('dragging');
});
document.addEventListener('dragover', (e) => {
  if (!drag.tab || !(e.target.closest && e.target.closest(drag.tab.row === 'proj' ? '#projs' : '#wfs .wfrow'))) return;
  e.preventDefault(); // without it there is no drop
  const t = tabAt(e);
  document.querySelectorAll('#wfs .dropl, #wfs .dropr').forEach((x) => x !== t && x.classList.remove('dropl', 'dropr'));
  if (t) { const r = afterHalf(t, e); t.classList.toggle('dropr', r); t.classList.toggle('dropl', !r); }
});
document.addEventListener('drop', (e) => {
  const t = tabAt(e);
  if (!drag.tab || !t) return;
  e.preventDefault();
  const { row, id } = drag.tab, list = (row === 'proj' ? projList() : wfList()).map((x) => x.id).filter((x) => x !== id);
  list.splice(list.indexOf(t.dataset.id) + (afterHalf(t, e) ? 1 : 0), 0, id);
  const pid = (curWf() || {}).project;
  const all = row === 'proj' ? [...S.projects].sort(byProjOrder) : S.workflows.filter((w) => w.project === pid).sort(byWfOrder);
  const ids = fullOrder(all.map((x) => x.id), list, new Set(list));
  post(row === 'proj' ? '/api/projects/order' : '/api/workflows/order', row === 'proj' ? { ids } : { project: pid, ids }).catch(() => render());
});
document.addEventListener('dragend', () => { if (!drag.tab) return; drag.tab = null; unmark(); render(); });
// Archive: hides the tab; agents keep running, so archiving with some at work asks first and says so.
const setArch = (kind, id, archived) => post(`/api/${kind}/${id}`, { archived });
// The dialog may be gone by the time the answer comes (Esc, or the button was in the top bar): then only repaint.
const archDone = (pr) => pr.then(() => UI.dlg && closeDlg(), (er) => { if (!UI.dlg) return render(); UI.dlg.err = er.message; openDlg(UI.dlg); });
const wfIdsOf = (pid) => new Set(S.workflows.filter((w) => w.project === pid).map((w) => w.id));
on('wfarch', (b, id, e) => { if (running(S.agents, new Set([UI.wf]))) { UI.dlg.confirm = 'arch'; return openDlg(UI.dlg); } return archDone(setArch('workflows', UI.wf, true)); });
on('wfarchok', (b, id, e) => archDone(setArch('workflows', UI.wf, true)));
on('projarch', (b, id, e) => { if (running(S.agents, wfIdsOf(id))) { UI.dlg.confirm = 'arch'; return openDlg(UI.dlg); } return archDone(setArch('projects', id, true)); });
on('projarchok', (b, id, e) => archDone(setArch('projects', id, true)));
on('archno', (b, id, e) => { UI.dlg.confirm = false; return openDlg(UI.dlg); });
on('wfunarch', (b, id, e) => archDone(setArch('workflows', id, false)));
on('projunarch', (b, id, e) => archDone(setArch('projects', id, false)));
on('showwfarch', (b, id, e) => { UI.showWfArch = !UI.showWfArch; UI.wfArchMenu = false; store.set('floss.showWfArch', UI.showWfArch); return render(); });
on('wfarchmenu', (b, id, e) => { UI.wfArchMenu = !UI.wfArchMenu; return render(true); });
on('wfarchsel', (b, id, e) => { closeWfArchMenu(); return openDlg({ kind: 'archsel', sel: [] }); });
// The menu closes on a click outside it, or Esc (focus goes back to its button; keys.js, which listens later, then does nothing with it).
document.addEventListener('mousedown', (e) => { if (UI.wfArchMenu && !(e.target.closest && e.target.closest('.farchsp'))) closeWfArchMenu(); });
document.addEventListener('keydown', (e) => { if (e.key !== 'Escape' || !UI.wfArchMenu) return; e.stopImmediatePropagation(); closeWfArchMenu(); const b = $('#wfs [data-act="wfarchmenu"]'); if (b) b.focus(); });
// The same column again flips its order; another one starts A to Z, or newest first.
on('archsort', (b, id, e) => { const s = b.dataset.s, o = UI.archSort; UI.archSort = { by: s, dir: o.by === s ? -o.dir : s === 'name' ? 1 : -1 }; store.set('floss.archSort', UI.archSort); return archSelRedraw(); });
document.addEventListener('change', (e) => {
  const d = UI.dlg, x = e.target;
  if (!d || d.kind !== 'archsel' || !x.matches('#dlg [data-archsel]')) return;
  d.sel = d.sel.filter((id) => id !== x.dataset.archsel).concat(x.checked ? [x.dataset.archsel] : []);
  const b = $('#dlg [data-act="archunarch"]'); b.disabled = !d.sel.length || !!d.busy; b.textContent = unarchLabel(d.sel.length);
});
// While the requests are under way the button stays disabled, also when a patch redraws the dialog; an error re-opens it enabled.
on('archunarch', (b, id, e) => { const d = UI.dlg; if (!d.sel.length || d.busy) return; d.busy = true; b.disabled = true;
  return archDone(Promise.all(d.sel.map((x) => setArch('workflows', x, false))).finally(() => { d.busy = false; })); });
on('showprojarch', (b, id, e) => { UI.showProjArch = !UI.showProjArch; store.set('floss.showProjArch', UI.showProjArch); return render(); });
// A new workflow starts in a project (the current one, or the one whose dialog asked) with that project's folders.
const newWfDlg = (p = shown(S.projects, false).sort(byProjOrder)[0]) => openDlg({ kind: 'wf', project: p && p.id, dirs: [...((p && p.dirs) || [])] });
on('wfnew', (b, id, e) => { return newWfDlg(projOf(UI.wf) || undefined); });
on('projnew', (b, id, e) => { return openDlg({ kind: 'proj', dirs: [] }); });
on('projedit', (b, id, e) => { { const p = S.projects.find((x) => x.id === id); return openDlg({ kind: 'projedit', id, dirs: [...((p && p.dirs) || [])] }); } });
on('projwfnew', (b, id, e) => { return newWfDlg(S.projects.find((x) => x.id === id)); });
on('projdel', (b, id, e) => { UI.dlg.confirm = true; return openDlg(UI.dlg); });
on('projdelno', (b, id, e) => { UI.dlg.confirm = false; return openDlg(UI.dlg); });
on('projdelok', (b, id, e) => { if (b.disabled) return; b.disabled = true; return post(`/api/projects/${id}`, {}, 'DELETE').then(closeDlg, (er) => { UI.dlg.err = er.message; openDlg(UI.dlg); }); });
on('projlaysave', (b, id, e) => {
  return saveToProject().then((p) => { const r = $('#dlg [data-act="projlayreset"]'); if (r) { r.disabled = false; r.removeAttribute('title'); } dlgSay(`Saved the layout to ${p.name}.`, true); }, (er) => dlgSay(er.message));
});
on('projlayreset', (b, id, e) => { { const p = projOf(UI.wf);
  return resetToProject() ? dlgSay(`This workflow now has the layout of ${p.name}.`, true) : dlgSay(p && p.layout ? "The browser's storage is full, so the layout stays as it was." : 'This project has no layout yet.'); } });
// Another project in the New workflow dialog: its folders replace the list while the list is still the last project's.
document.addEventListener('change', (e) => {
  const d = UI.dlg, sel = e.target;
  if (!d || d.kind !== 'wf' || !sel.matches('#dlg [data-wfproj]')) return;
  const from = S.projects.find((x) => x.id === d.project), to = S.projects.find((x) => x.id === sel.value);
  d.project = sel.value;
  if (to && (!from || sameDirs(d.dirs, from.dirs))) { d.dirs = [...to.dirs]; $('#dirlist').innerHTML = dirsHTML(d); }
});
on('wfdel', (b, id, e) => { UI.dlg.confirm = true; return openDlg(UI.dlg); });
on('wfdelno', (b, id, e) => { UI.dlg.confirm = false; return openDlg(UI.dlg); });
on('wfdelok', (b, id, e) => { return post(`/api/workflows/${UI.wf}`, {}, 'DELETE').then(closeDlg, (er) => { UI.dlg.err = er.message; openDlg(UI.dlg); }); });
on('wfrename', (b, id, e) => { { const w = S.workflows.find((x) => x.id === UI.wf); return openDlg({ kind: 'wfname', desc0: (w && w.description) || '', dirs: [...((w && w.dirs) || [])] }); } });
on('dirpick', (b, id, e) => { return pickDirs(b); });
on('diradd', (b, id, e) => { { const i = $('#dlg [data-dirin]'); addDirs([i.value.trim()]); i.value = ''; return i.focus(); } });
on('dirdel', (b, id, e) => { UI.dlg.dirs.splice(+b.dataset.i, 1); $('#dirlist').innerHTML = dirsHTML(UI.dlg); return; });
