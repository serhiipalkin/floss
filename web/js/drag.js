// Drag a block by its grip; dropping over another block puts it above that block, anywhere else in a column puts it last.
// Put chat id just before (or after) chat at; the order is the workflow's openChats.
import { A } from './agents.js';
import { mentionOf } from './blocks/composer.js';
import { taskOf, taskSave } from './blocks/tasks.js';
import { attach, openDlg } from './dialogs.js';
import { ccSet, moveBlock, moveCol, moveRow, setLayout } from './layout.js';
import { render } from './render.js';
import { UI, curChats, drag, inWf, setChats } from './state.js';
import { $ } from './util.js';

export function moveChat(id, at, after) {
  const l = curChats().filter((x) => inWf(A(x)) && x !== id);
  l.splice(l.indexOf(at) + (after ? 1 : 0), 0, id);
  setChats(l); render(true);
}
// As in editor tabs: the slot follows the pointer live, and the other chats slide aside to make room for it.
export function slideChats(move) {
  const cols = [...document.querySelectorAll('#chats .chcol')], before = new Map(cols.map((c) => [c, c.getBoundingClientRect()]));
  move();
  for (const c of cols) {
    const a = before.get(c), b = c.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (!dx && !dy) continue;
    c.classList.remove('slide'); c.style.transform = `translate(${dx}px,${dy}px)`; void c.offsetWidth;
    c.classList.add('slide'); c.style.transform = '';
    // While it slides it still sits under the pointer; ignore it until it lands or the slot would swap straight back.
    c.dataset.sliding = 1; clearTimeout(c.slideT); c.slideT = setTimeout(() => delete c.dataset.sliding, 160);
  }
}
// Tasks in edit mode: drag one by its grip onto another task of the same folder to put it there.
export const taskDrop = (e) => { const r = drag.task && e.target.closest && e.target.closest('.trow'); return r && r.dataset.root === drag.task.root && +r.dataset.ti !== drag.task.i ? r : null; };
// An image in a chat can be dragged onto any message box to attach it there too.
export function insertRef(id, file) {
  const t = document.querySelector(`[data-draft="${CSS.escape(id)}"]`), d = UI.drafts[id] || '', at = t ? t.selectionStart : d.length;
  const m = (at && !/\s/.test(d[at - 1]) ? ' ' : '') + mentionOf(file) + (/^\s/.test(d.slice(at)) ? '' : ' ');
  UI.drafts[id] = d.slice(0, at) + m + d.slice(at);
  render(true);
  const n = document.querySelector(`[data-draft="${CSS.escape(id)}"]`); if (n) { n.focus({ preventScroll: true }); n.setSelectionRange(at + m.length, at + m.length); }
}
export async function attachSent(id, name) {
  try { const r = await fetch(`/images/${encodeURIComponent(name)}`); if (!r.ok) throw new Error(r.status); attach(id, [await r.blob()]); }
  catch { alert('That image could not be loaded; attach it again from your files.'); }
}
// Anywhere on a chat counts as its message box; the box lights up to show where it lands.
export const dropComp = (t) => t.closest && (t.closest('[data-comp]') || t.closest('.chcol')?.querySelector('[data-comp]'));
export const dropZone = (t) => t.closest && (t.closest('.chcol') || t.closest('[data-comp]'));
export const fileDrag = (e) => !drag.blk && !drag.chat && (drag.img || drag.ref || (e.dataTransfer && [...e.dataTransfer.types].includes('Files')));
// Arrange cards: the dragged card's slot follows the pointer; dropping saves the cards' order as the layout (blocks) or the open chats' order (chats).
// Arrange columns: drag a column's title onto another column to move it to that position.
// Arrange rows: drag a row's title onto another row to move it above that row, or below it in the row's lower half.
document.addEventListener('dragstart', (e) => {
  const cg = e.target.closest && e.target.closest('[data-cgrip]');
  if (cg) {
    drag.chat = cg.dataset.cgrip; const c = cg.closest('.chcol');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag.chat); e.dataTransfer.setDragImage(c, 20, 20);
    return requestAnimationFrame(() => c.classList.add('ph'));
  }
  const g = e.target.closest && e.target.closest('.bgrip'); if (!g) return;
  const b = g.closest('[data-blk]'); drag.blk = b.dataset.blk;
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag.blk); e.dataTransfer.setDragImage(b, 20, 20);
  requestAnimationFrame(() => b.classList.add('dragging'));
});
document.addEventListener('dragover', (e) => {
  if (!drag.chat || !e.target.closest || !e.target.closest('#chats')) return;
  e.preventDefault();
  const ph = document.querySelector(`#chats .chcol[data-col="${CSS.escape(drag.chat)}"]`), c = e.target.closest('.chcol');
  if (!ph || !c || c === ph || c.dataset.sliding) return;
  const after = ph.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING;
  slideChats(() => c.parentNode.insertBefore(ph, after ? c.nextSibling : c));
});
document.addEventListener('drop', (e) => {
  if (!drag.chat || !e.target.closest || !e.target.closest('#chats')) return;
  e.preventDefault();
  const l = [...document.querySelectorAll('#chats .chcol')].map((c) => c.dataset.col);
  drag.chat = null; drag.paintLater = false;
  setChats(l); render(true);
});
document.addEventListener('dragend', () => {
  if (!drag.chat) return;
  drag.chat = null; drag.paintLater = false; render(true); // dropped outside the chats: back to the saved order
});
document.addEventListener('dragover', (e) => {
  const c = drag.blk && e.target.closest && e.target.closest('.lcol'); if (!c) return;
  e.preventDefault();
  document.querySelectorAll('.lcol.over').forEach((x) => x !== c && x.classList.remove('over')); c.classList.add('over');
});
document.addEventListener('dragstart', (e) => {
  const g = e.target.closest && e.target.closest('.tgrip'); if (!g) return;
  const r = g.closest('.trow'); drag.task = { root: r.dataset.root, i: +r.dataset.ti };
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', taskOf(drag.task.root, drag.task.i).label); e.dataTransfer.setDragImage(r, 20, 20);
});
document.addEventListener('dragover', (e) => {
  if (!drag.task) return;
  const r = taskDrop(e); document.querySelectorAll('.trow.over').forEach((x) => x !== r && x.classList.remove('over'));
  if (r) { e.preventDefault(); r.classList.add('over'); }
});
document.addEventListener('drop', (e) => {
  const r = taskDrop(e); if (!r) return;
  e.preventDefault(); const { root, i } = drag.task;
  taskSave(root, { op: 'move', i, label: taskOf(root, i).label, to: +r.dataset.ti }).catch((er) => alert(er.message));
});
document.addEventListener('dragend', () => { if (!drag.task) return; drag.task = null; document.querySelectorAll('.trow.over').forEach((x) => x.classList.remove('over')); render(); });
// A row from Files, Docs, Visual or Favourites, or a file link in a chat, dropped on a chat puts its "@" mention at the caret.
document.addEventListener('dragstart', (e) => { const r = e.target.closest && e.target.closest('[data-ref]'); if (r) { drag.ref = r.dataset.ref; e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', mentionOf(drag.ref)); } });
document.addEventListener('dragstart', (e) => { const t = e.target.closest && e.target.closest('a.thumb[data-id]'); if (t) { drag.img = t.dataset.id.slice(4); e.dataTransfer.effectAllowed = 'copy'; } });
document.addEventListener('dragend', () => { drag.img = drag.ref = null; document.querySelectorAll('.fcomp.drop').forEach((x) => x.classList.remove('drop')); });
document.addEventListener('dragover', (e) => {
  if (!fileDrag(e)) return;
  e.preventDefault(); // also keeps a file dropped elsewhere from replacing the page
  const c = dropComp(e.target);
  e.dataTransfer.dropEffect = c ? 'copy' : 'none';
  document.querySelectorAll('.fcomp.drop').forEach((x) => x !== c && x.classList.remove('drop')); if (c) c.classList.add('drop');
});
document.addEventListener('dragleave', (e) => { const z = dropZone(e.target); if (z && !z.contains(e.relatedTarget)) dropComp(e.target)?.classList.remove('drop'); });
document.addEventListener('drop', (e) => {
  if (!fileDrag(e)) return;
  e.preventDefault();
  const c = dropComp(e.target);
  document.querySelectorAll('.fcomp.drop').forEach((x) => x.classList.remove('drop'));
  if (c) drag.ref ? insertRef(c.dataset.comp, drag.ref) : drag.img ? attachSent(c.dataset.comp, drag.img) : attach(c.dataset.comp, e.dataTransfer.files);
});
document.addEventListener('drop', (e) => {
  const c = drag.blk && e.target.closest && e.target.closest('.lcol'); if (!c) return;
  e.preventDefault();
  const over = e.target.closest('[data-blk]'), before = over && over.dataset.blk !== drag.blk ? over.dataset.blk : null;
  if (UI.cc.c.includes(+c.dataset.lcol)) ccSet({ ...UI.cc, c: UI.cc.c.filter((x) => x !== +c.dataset.lcol) }); // dropped on a folded column: it unfolds to show the block
  moveBlock(drag.blk, +c.dataset.lcol, over && !before ? UI.lay[UI.lay.findIndex((p) => p.id === drag.blk) + 1]?.id || null : before);
});
document.addEventListener('dragend', () => { drag.blk = null; document.querySelectorAll('.lcol.over,.panel.dragging').forEach((x) => x.classList.remove('over', 'dragging')); });
document.addEventListener('dragstart', (e) => {
  const c = e.target.closest && e.target.closest('[data-arr]'); if (!c) return;
  drag.arr = c.dataset.arr;
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag.arr);
  requestAnimationFrame(() => c.classList.add('ph'));
});
document.addEventListener('dragover', (e) => {
  const g = drag.arr && e.target.closest && e.target.closest('.arrg'); if (!g) return;
  e.preventDefault();
  const ph = g.querySelector(`[data-arr="${CSS.escape(drag.arr)}"]`), c = e.target.closest('[data-arr]');
  if (!ph || !c || c === ph) return;
  g.insertBefore(ph, ph.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING ? c.nextSibling : c);
});
document.addEventListener('dragover', (e) => {
  const col = drag.arr && e.target.closest && e.target.closest('.arrcol'); if (!col) return;
  e.preventDefault();
  const ph = $(`[data-arr="${CSS.escape(drag.arr)}"]`), next = [...col.querySelectorAll('[data-arr]')].find((x) => x !== ph && e.clientY < x.getBoundingClientRect().top + x.offsetHeight / 2) || null;
  if (next ? ph.nextElementSibling !== next : col.lastElementChild !== ph) col.insertBefore(ph, next);
});
document.addEventListener('drop', (e) => {
  if (!drag.arr || !e.target.closest || !e.target.closest('.arrg')) return;
  e.preventDefault(); drag.arr = null;
  setChats([...document.querySelectorAll('.arrg [data-arr]')].map((x) => x.dataset.arr)); render(true);
  openDlg(UI.dlg);
});
document.addEventListener('drop', (e) => {
  if (!drag.arr || !e.target.closest || !e.target.closest('.arrcol')) return;
  e.preventDefault(); drag.arr = null;
  const lay = [...document.querySelectorAll('.arrcol')].flatMap((c) => [...c.querySelectorAll('[data-arr]')].map((x) => ({ id: x.dataset.arr, col: +c.dataset.acol })));
  setLayout([...lay, ...UI.lay.filter((p) => !lay.some((q) => q.id === p.id))]);
  openDlg(UI.dlg);
});
document.addEventListener('dragstart', (e) => {
  const g = e.target.closest && e.target.closest('[data-acolgrip]'); if (!g) return;
  drag.col = +g.dataset.acolgrip;
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', `col ${drag.col}`); e.dataTransfer.setDragImage(g.parentElement, 20, 20);
  requestAnimationFrame(() => g.parentElement.classList.add('ph'));
});
document.addEventListener('dragover', (e) => {
  if (drag.col === null) return;
  const col = e.target.closest && e.target.closest('.arrcol');
  document.querySelectorAll('.arrcol.over').forEach((x) => x !== col && x.classList.remove('over'));
  if (!col) return;
  e.preventDefault(); col.classList.toggle('over', +col.dataset.acol !== drag.col);
});
document.addEventListener('drop', (e) => {
  const col = drag.col !== null && e.target.closest && e.target.closest('.arrcol'); if (!col) return;
  e.preventDefault();
  const from = drag.col; drag.col = null;
  const r = col.getBoundingClientRect();
  if (+col.dataset.acol !== from) moveCol(from, +col.dataset.acol, e.clientX > r.left + r.width / 2);
  openDlg(UI.dlg);
});
document.addEventListener('dragend', () => { if (drag.col === null) return; drag.col = null; if (UI.dlg && UI.dlg.kind === 'arrange') openDlg(UI.dlg); });
document.addEventListener('dragstart', (e) => {
  const g = e.target.closest && e.target.closest('[data-arowgrip]'); if (!g) return;
  drag.row = +g.dataset.arowgrip;
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', `row ${drag.row}`); e.dataTransfer.setDragImage(g.closest('.arrrow'), 20, 20);
  requestAnimationFrame(() => g.closest('.arrrow').classList.add('ph'));
});
document.addEventListener('dragover', (e) => {
  if (drag.row === null) return;
  const row = e.target.closest && e.target.closest('.arrrow');
  document.querySelectorAll('.arrrow.over').forEach((x) => x !== row && x.classList.remove('over'));
  if (!row) return;
  e.preventDefault(); row.classList.toggle('over', +row.dataset.arow !== drag.row);
});
document.addEventListener('drop', (e) => {
  const row = drag.row !== null && e.target.closest && e.target.closest('.arrrow'); if (!row) return;
  e.preventDefault();
  const from = drag.row, r = row.getBoundingClientRect(); drag.row = null;
  if (+row.dataset.arow !== from) moveRow(from, +row.dataset.arow, e.clientY > r.top + r.height / 2);
  openDlg(UI.dlg);
});
document.addEventListener('dragend', () => { if (drag.row === null) return; drag.row = null; if (UI.dlg && UI.dlg.kind === 'arrange') openDlg(UI.dlg); });
document.addEventListener('dragend', () => { if (!drag.arr) return; drag.arr = null; if (UI.dlg && UI.dlg.kind === 'arrange') openDlg(UI.dlg); }); // dropped outside: back to the saved layout
