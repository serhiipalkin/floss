import { A, nameOf } from './agents.js';
import { chatSections } from './blocks/chats.js';
import { fileSections, keepHeights } from './blocks/fileblock.js';
import { toggleMark } from './blocks/floating.js';
import { filesSections } from './blocks/files.js';
import { findSections } from './blocks/find.js';
import { goTo, graphSections } from './blocks/graph.js';
import { closeDlg, openDlg } from './dialogs.js';
import { altKey, nav } from './dlgnav.js';
import { render, restoreScroll, saveScroll } from './render.js';
import { on } from './router.js';
import { collPaint } from './side.js';
import { CC0, UI, curChats, inWf, rowsOf } from './state.js';
import { $, I, esc, isMac, store } from './util.js';

/* ---------- layout: blocks are moved between columns by dragging their header grip ---------- */
// The block sections are moved, never re-created, so their contents and listeners survive.
// Moving a block out of the page and back resets the scroll of everything in it, so the chats get theirs back.
export function layoutPaint() {
  keepHeights(); saveScroll();
  const live = $('#live'), n = UI.lc;
  const blks = Object.fromEntries([...live.querySelectorAll('[data-blk]')].map((b) => [b.dataset.blk, b]));
  const cols = [...Array(n)].map((_, i) => { const c = document.createElement('div'); c.className = 'lcol'; c.dataset.lcol = i; return c; });
  for (const p of UI.lay) {
    const b = blks[p.id]; if (!b) continue;
    const c = Math.min(p.col, n - 1);
    cols[c].append(b);
  }
  const rows = UI.lr.map((k, r) => {
    const row = document.createElement('div'), rc = cols.slice(rowStart(r), rowStart(r) + k);
    row.className = 'lrow'; row.dataset.lrow = r; row.style.setProperty('--lc', k);
    const names = (cs) => cs.flatMap((c) => [...c.querySelectorAll(':scope > [data-blk] > header h2')].map((h) => h.textContent)).join(' · ') || 'No blocks';
    rc.forEach((c) => { const i = +c.dataset.lcol, f = UI.cc.c.includes(i); c.classList.toggle('ccoll', f);
      c.insertAdjacentHTML('beforeend', `<button class="cbar" data-act="ccoll" data-i="${i}" title="Unfold this column">${I('foldh')}<span class="ell">${esc(names([c]))}</span></button>`);
      if (k > 1 && !f) c.insertAdjacentHTML('beforeend', `<button class="ghost ccb" data-act="ccoll" data-i="${i}" aria-label="Fold this column" title="Fold this column to a narrow strip; the other columns in its row get the room">${I('foldh')}</button>`); });
    const last = rc.filter((c) => !c.classList.contains('ccoll')).pop();
    if (UI.lr.length > 1 && last) last.insertAdjacentHTML('beforeend', `<button class="ghost ccb rcb" data-act="rcoll" data-i="${r}" aria-label="Fold this row" title="Fold this row to a bar; the rows below move up">${I('foldv')}</button>`);
    row.classList.toggle('rcoll', UI.lr.length > 1 && UI.cc.r.includes(r));
    row.insertAdjacentHTML('afterbegin', `<button class="rbar" data-act="rcoll" data-i="${r}" title="Unfold this row">${I('foldv')}<b>Row ${r + 1}</b><span class="ell">${esc(names(rc))}</span></button>`);
    // a divider sits after each open column that has another open one after it, skipping folded columns between them
    const open = rc.map((c, i) => i).filter((i) => !rc[i].classList.contains('ccoll'));
    open.slice(0, -1).forEach((i, n) => rc[i].insertAdjacentHTML('beforeend', `<div class="csplit" data-r="${r}" data-i="${i}" data-j="${open[n + 1]}" role="separator" aria-orientation="vertical" aria-label="Width of column ${i + 1} and ${open[n + 1] + 1}${UI.lr.length > 1 ? ` in row ${r + 1}` : ''}" tabindex="0" title="Drag to change column widths; double-click to make them equal"></div>`));
    row.append(...rc); return row;
  });
  const off = document.createElement('div'); off.hidden = true; // blocks not on this view wait here, contents intact
  off.append(...Object.values(blks).filter((b) => !cols.includes(b.parentNode)));
  live.replaceChildren(...rows, off);
  UI.lr.forEach((_, r) => colWidths(r, UI.lw[wKey(r)]));
  // The column switch sets a one-row layout; with more rows each row's columns are set in Arrange.
  for (const x of [$('#lcseg').previousElementSibling, $('#lcseg'), $('#lcn')]) x.hidden = UI.lr.length > 1;
  $('#lcn').value = n > 3 ? n : ''; // the presets cover 1 to 3
  document.querySelectorAll('#lcseg button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.n === n));
  restoreScroll();
}
export const rowStart = (r, lr = UI.lr) => lr.slice(0, r).reduce((t, x) => t + x, 0);
export const rowOf = (c) => { let r = 0; while (r < UI.lr.length - 1 && c >= rowStart(r + 1)) r++; return r; };
// Column widths are kept per row and its column count as fr values, shared by all views (row 1 by count alone); none means equal columns.
export const wKey = (r, lr = UI.lr) => r ? `${r}.${lr[r]}` : lr[0];
export function colWidths(r, w, save) {
  const k = wKey(r), row = $(`#live > .lrow[data-lrow="${r}"]`), r0 = rowStart(r);
  if (w) UI.lw[k] = w; else delete UI.lw[k];
  // a folded column keeps its width for when it unfolds
  if (row) row.style.setProperty('--lt', [...Array(UI.lr[r])].map((_, j) => UI.cc.c.includes(r0 + j) ? '34px' : `minmax(0,${(w ? w[j] : 1).toFixed(3)}fr)`).join(' '));
  if (save) store.set('floss.lw', UI.lw);
}
// Move the divider after column i of row r by dx pixels: column i and the next open one, j, trade width, each keeping at least 240px.
export function moveSplit(r, i, dx, px, j = i + 1) {
  const sum = px[i] + px[j], a = Math.min(sum - 240, Math.max(240, px[i] + dx));
  if (sum < 480) return;
  const w = px.slice(); w[i] = a; w[j] = sum - a;
  const f = (j) => UI.cc.c.includes(rowStart(r) + j), old = UI.lw[wKey(r)], open = w.filter((_, j) => !f(j));
  const avg = open.reduce((t, x) => t + x, 0) / open.length;
  colWidths(r, w.map((x, j) => f(j) ? (old ? old[j] : 1) : x / avg));
}
export const colPx = (r) => [...document.querySelectorAll(`#live > .lrow[data-lrow="${r}"] > .lcol`)].map((c) => c.getBoundingClientRect().width);
// Each workflow has its own layout, and in it each phase view its own blocks, rows and columns: Brainstorm keeps floss.lay@<wf> /
// floss.lc@<wf> / floss.lr@<wf>, view p keeps floss.lay.p@<wf> / … (by default just its mock). A workflow with none yet starts
// from the layout all workflows used to share (floss.lay, floss.lay.p, …). Column widths are per row and column count, shared by all.
export const viewKey = (k, p) => p ? `floss.${k}.${p}` : `floss.${k}`;
export const layKey = (k, p) => `${viewKey(k, p)}@${UI.wf}`;
export const layGet = (k, p, d) => store.get(layKey(k, p), store.get(viewKey(k, p), d));
export function viewLoad(p) {
  UI.view = p; UI.layWf = UI.wf; UI.layOld = store.get(layKey('lay', p)) == null;
  UI.lay = layGet('lay', p, p ? [{ id: 'mock', col: 0 }] : UI.lay0);
  UI.lc = layGet('lc', p, 1);
  UI.lr = rowsOf(layGet('lr', p), UI.lc);
  UI.cc = layGet('cc', p, CC0());
  graphSections(); filesSections(); findSections(); fileSections(); chatSections(); layoutPaint(); collPaint();
}
// Blocks this view can add from Arrange: the fixed ones (the mock only on views that have one); file blocks come from their rows.
export const BLKS = () => ['chats', 'flow', 'favs', 'docs', 'notes', 'vis', 'wdirs', 'files', 'repos', 'chg', 'mrs', 'tasks', 'graph', 'dec', 'out', ...(UI.view ? ['mock'] : [])];
export function setLayout(lay, lr = UI.lr) {
  if (lr !== UI.lr) ccSet(CC0());
  UI.lay = lay; UI.lr = lr; UI.lc = lr.reduce((t, x) => t + x, 0);
  store.set(layKey('lay', UI.view), lay); store.set(layKey('lc', UI.view), UI.lc); store.set(layKey('lr', UI.view), lr);
  layoutPaint();
}
// Add block k below block after, in its column (first in the first column when after isn't there); with col, at the end of column col.
export function addBlock(k, after, col) {
  const at = UI.lay.findIndex((p) => p.id === after), lay = UI.lay.slice();
  if (col != null) lay.push({ id: k, col });
  else lay.splice(at + 1, 0, { id: k, col: at < 0 ? 0 : UI.lay[at].col });
  setLayout(lay); collPaint();
}
export function ccSet(cc) { UI.cc = cc; store.set(layKey('cc', UI.view), cc); }
// Fold or unfold column or row i (k = 'c' or 'r').
export function ccToggle(k, i) {
  const l = UI.cc[k]; ccSet({ ...UI.cc, [k]: l.includes(i) ? l.filter((x) => x !== i) : [...l, i] });
  layoutPaint();
}
// Move a block to column col; before = id of the block it should sit above, or null for the end of that column.
export function moveBlock(id, col, before) {
  const lay = UI.lay.map((p) => ({ ...p, col: Math.min(p.col, UI.lc - 1) })), it = lay.find((p) => p.id === id);
  lay.splice(lay.indexOf(it), 1); it.col = col;
  const at = before ? lay.findIndex((p) => p.id === before) : -1;
  if (at < 0) lay.push(it); else lay.splice(at, 0, it);
  setLayout(lay);
}
// The columns as a list {r: row, c: column}, top row first; rows, columns and their blocks change by editing it and passing it to reshape.
export const colList = () => UI.lr.flatMap((k, r) => [...Array(k)].map((_, i) => ({ r, c: rowStart(r) + i })));
// Rebuild the layout from an edited column list, in its new order: entries with the same r form a row (a new r makes a new row,
// c = -1 a new empty column). Blocks go with their column; those of a column left out go to the column at index home.
// A row keeps its widths if it still has all its columns and no new ones.
export function reshape(cols, home = 0) {
  const n = UI.lc, rs = [...new Set(cols.map((x) => x.r))], lr = rs.map((r) => cols.filter((x) => x.r === r).length);
  const lw = rs.map((r) => { const cs = cols.filter((x) => x.r === r), w = UI.lw[wKey(r)];
    return w && typeof r === 'number' && cs.length === UI.lr[r] && cs.every((x) => x.c >= 0 && rowOf(x.c) === r) ? cs.map((x) => w[x.c - rowStart(r)]) : null; });
  lr.forEach((_, r) => { if (lw[r]) UI.lw[wKey(r, lr)] = lw[r]; else delete UI.lw[wKey(r, lr)]; });
  store.set('floss.lw', UI.lw);
  setLayout(UI.lay.map((p) => { const i = cols.findIndex((x) => x.c === Math.min(p.col, n - 1)); return { ...p, col: i < 0 ? Math.min(home, cols.length - 1) : i }; }), lr);
}
// Move column from next to column to (after it if after), in that column's row; a row left with no columns goes away.
export function moveCol(from, to, after) {
  const l = colList(), it = l.find((x) => x.c === from); l.splice(l.indexOf(it), 1);
  const t = l.find((x) => x.c === to); it.r = t.r;
  l.splice(l.indexOf(t) + (after ? 1 : 0), 0, it);
  reshape(l);
}
// Move row from above row to (below it if after).
export function moveRow(from, to, after) {
  const order = UI.lr.map((_, r) => r).filter((r) => r !== from);
  order.splice(order.indexOf(to) + (after ? 1 : 0), 0, from);
  reshape(order.flatMap((r) => colList().filter((x) => x.r === r)));
  if (UI.dlg && UI.dlg.fold) UI.dlg.fold = order.map((r) => UI.dlg.fold[r]); // a folded row stays folded where it lands
}
export const addRow = () => reshape([...colList(), { r: 'new', c: -1 }]);
// Split a row: one more column at its right end.
export function addCol(r) { const l = colList(); l.splice(rowStart(r) + UI.lr[r], 0, { r, c: -1 }); reshape(l); }
// Removing a column or a row moves its blocks to the column before it (the first one if there is none).
export const delCol = (c) => reshape(colList().filter((x) => x.c !== c), Math.max(0, c - 1));
export const delRow = (r) => reshape(colList().filter((x) => x.r !== r), Math.max(0, rowStart(r) - 1));
// Arrange: every block as a placeholder card in its column; Chats lists its open chats' titles, the rest show their title only.
// With what = 'chats' it arranges the chats inside the Chats block instead: one card per open chat, in the block's own columns.
export function arrangeHTML(what) {
  if (what === 'chats') {
    const open = curChats().filter((id) => inWf(A(id)));
    const cards = open.map((id) => { const a = A(id); return `<div class="arrc" tabindex="0" draggable="true" data-arr="${esc(id)}" data-act="arrgo" data-id="${esc(id)}" title="Drag to move; click to go to this chat"><b class="ell">${a.kind !== 'top' ? '↳ ' : ''}${esc(a.title)}</b><span>${esc(nameOf(a))}</span><i></i><i style="width:60%"></i></div>`; });
    return `<h2>Arrange chats</h2><p>Drag a chat to another place; the chats behind change when you drop it. Press a chat's number to go to it.</p><div class="arr arrg" style="--lc:${UI.cols || Math.min(open.length, 3)}">${cards.join('')}</div><div class="acts"><button class="pri" data-act="dlgx">Done</button></div>`;
  }
  return `<h2>Arrange blocks</h2><p>Drag a block to another place, column or row, or a column or row by its title to another position; the page behind changes when you drop it. Press a block's number to go to it.</p><div class="arrs">${mapHTML()}</div><div class="row" style="margin-top:10px"><button data-act="arrrowadd">Add row</button></div>${addHTML()}<div class="acts"><button class="pri" data-act="dlgx">Done</button></div>`;
}
// The view's blocks as rows of columns of cards, as Arrange edits them. With ro it is read-only (the bell's "Needs you"): no drag, remove,
// add or fold controls; a card's click runs act, the cards in hot are marked and the rest dimmed, and in Chats the chats in asks are
// marked (clicking one runs act with data-chat). Blocks in hot that this view lacks follow in a last row.
export function mapHTML(ro) {
  const n = UI.lc, blks = Object.fromEntries([...document.querySelectorAll('#live [data-blk]')].map((b) => [b.dataset.blk, b]));
  const chat = (x) => ro && ro.asks.has(x) ? `<span class="ell ask" tabindex="0" data-act="${ro.act}" data-id="chats" data-chat="${esc(x)}" title="Go to this chat">${esc(A(x).title)}</span>` : `<span class="ell">${esc(A(x).title)}</span>`;
  // Chats lists its open chats; read-only, also a closed one that asks.
  const chats = () => { const l = curChats().filter((x) => inWf(A(x))); return ro ? [...l, ...[...ro.asks].filter((x) => !l.includes(x))] : l; };
  const card = (id) => {
    const b = blks[id]; if (!b) return '';
    const body = UI.coll[id] ? '<span>Collapsed</span>' : id === 'chats' ? chats().map(chat).join('') || '<span>No open chats</span>' : '<i></i><i style="width:60%"></i>';
    if (ro) return `<div class="arrc${UI.coll[id] ? ' coll' : ''}${ro.hot.has(id) ? ' hot' : ' dim'}" tabindex="0" data-act="${ro.act}" data-id="${esc(id)}" title="Go to this block"><b class="ell">${esc(b.getAttribute('aria-label'))}</b>${body}</div>`;
    return `<div class="arrc${UI.coll[id] ? ' coll' : ''}" tabindex="0" draggable="true" data-arr="${esc(id)}" data-act="arrgo" data-id="${esc(id)}" title="Drag to move; click to go to this block"><b class="ell">${esc(b.getAttribute('aria-label'))}</b>${body}<button class="ghost arrx" data-act="arrdel" data-id="${esc(id)}" aria-label="Remove from this view" title="Remove from this view">×</button></div>`;
  };
  const col = (i, j) => `<div class="arrcol"${ro ? '' : ` data-acol="${i}"`}>${n > 1 && !ro ? `<div class="arrch" draggable="true" data-acolgrip="${i}" title="Drag onto another column, in this row or another, to move this column there"><span aria-hidden="true">⠿</span>Column ${j + 1}<button class="ghost arrx" data-act="arrcoldel" data-i="${i}" aria-label="Remove this column" title="Remove this column; its blocks move to the column before it">×</button></div>` : ''}${UI.lay.filter((p) => Math.min(p.col, n - 1) === i).map((p) => card(p.id)).join('')}</div>`;
  const cols = (r, k) => [...Array(k)].map((_, j) => col(rowStart(r) + j, j)).join('');
  if (ro) {
    const off = [...ro.hot].filter((id) => blks[id] && !UI.lay.some((p) => p.id === id));
    return UI.lr.map((k, r) => `<div class="arrrow"><div class="arr" style="--lc:${k}">${cols(r, k)}</div></div>`).join('')
      + (off.length ? `<div class="arrrow"><div class="arrrh"><span>Not on this view</span></div><div class="arr" style="--lc:1"><div class="arrcol">${off.map(card).join('')}</div></div></div>` : '');
  }
  // A folded row shows only its title and its blocks' names, so a tall row is easy to drag past.
  const fold = (r) => !!(UI.dlg.fold && UI.dlg.fold[r]);
  const names = (r) => UI.lay.filter((p) => rowOf(Math.min(p.col, n - 1)) === r && blks[p.id]).map((p) => esc(blks[p.id].getAttribute('aria-label'))).join(', ') || 'No blocks';
  const many = UI.lr.length > 1;
  return UI.lr.map((k, r) => `<div class="arrrow${fold(r) ? ' fold' : ''}" data-arow="${r}"><div class="arrrh">${many ? `<span draggable="true" data-arowgrip="${r}" title="Drag onto another row to move this row there"><button class="ghost arrf" data-act="arrrowfold" data-i="${r}" aria-expanded="${!fold(r)}" aria-label="${fold(r) ? 'Unfold' : 'Fold'} row ${r + 1}" title="${fold(r) ? 'Show this row\'s columns' : 'Show only this row\'s title'}">${fold(r) ? '▸' : '▾'}</button><span aria-hidden="true">⠿</span>Row ${r + 1}${fold(r) ? `<small class="ell">${names(r)}</small>` : ''}</span>` : '<span></span>'}<button data-act="arrcoladd" data-i="${r}" title="Split this row: one more column at its right end">Add column</button>${many ? `<button data-act="arrrowdel" data-i="${r}" title="Its blocks move to the row above">Remove row</button>` : ''}</div>${fold(r) ? '' : `<div class="arr" style="--lc:${k}">${cols(r, k)}</div>`}</div>`).join('');
}
// Where a new block goes: the view's rows of columns, each a button listing its blocks; picking one runs go(col) with that column,
// "New row" with a new bottom row's. With d.merge (a file block's id) the same map picks a block instead: each other file block is a button.
export const pickPlace = (title, go) => openDlg({ kind: 'place', title, go });
export function placeHTML(d) {
  const n = UI.lc, name = (id) => { const b = $(`#live [data-blk="${CSS.escape(id)}"]`); return b ? esc(b.getAttribute('aria-label')) : ''; };
  const col = (r, j) => { const c = rowStart(r) + j, ps = UI.lay.filter((p) => Math.min(p.col, n - 1) === c && name(p.id)), l = ps.map((p) => name(p.id));
    if (d.merge) return `<div class="arrcol plm">${ps.map((p) => p.id.startsWith('f:') && p.id !== d.merge ? `<button class="plc ell" data-act="fbmergeto" data-id="${esc(p.id)}" title="Merge into this block">${name(p.id)}</button>` : `<span class="ell${p.id === d.merge ? ' cur' : ''}">${name(p.id)}</span>`).join('') || '<span>Empty</span>'}</div>`;
    return `<button class="arrcol plc" data-act="place" data-i="${c}" title="Put it at the end of row ${r + 1}, column ${j + 1}">${l.map((x) => `<span class="ell">${x}</span>`).join('') || '<span class="faint">Empty</span>'}</button>`; };
  if (d.merge) return `<h2>Merge into a block</h2><p>Pick the block to merge ${esc(d.title)} into; it becomes a tab there. Only blocks that show a file can take it.</p>
    <div class="arrs nmap">${UI.lr.map((k, r) => `<div class="arr" style="--lc:${k}">${[...Array(k)].map((_, j) => col(r, j)).join('')}</div>`).join('')}</div>
    <div class="acts"><button data-act="dlgx">Cancel</button></div>`;
  return `<h2>Move to a block</h2><p>Pick the column for ${esc(d.title)}; it goes at the end of that column.</p>
    <div class="arrs nmap">${UI.lr.map((k, r) => `<div class="arr" style="--lc:${k}">${[...Array(k)].map((_, j) => col(r, j)).join('')}</div>`).join('')}
    <button class="arrcol plc plnew" data-act="place" data-i="new" title="Add a row at the bottom and put it there"><span>New row</span></button></div>
    <div class="acts"><button data-act="dlgx">Cancel</button></div>`;
}
// The blocks this view doesn't have yet; adding one puts it at the end of the first column.
export function addHTML() {
  const l = BLKS().filter((id) => !UI.lay.some((p) => p.id === id));
  return l.length ? `<div class="row" style="margin-top:12px;flex-wrap:wrap"><span class="muted" style="font-size:12px">Add to this view</span>${l.map((id) => `<button data-act="arradd" data-id="${id}">${esc($(`#live [data-blk="${id}"]`).getAttribute('aria-label'))}</button>`).join('')}</div>` : '';
}

on('ccoll', (b, id, e) => { return ccToggle('c', +b.dataset.i); });
on('rcoll', (b, id, e) => { return ccToggle('r', +b.dataset.i); });
on('bcoll', (b, id, e) => { { const k = b.closest('[data-blk]').dataset.blk; if (UI.coll[k]) delete UI.coll[k]; else UI.coll[k] = true; store.set('floss.coll', UI.coll); saveScroll(); collPaint(); return restoreScroll(); } });
on('bclose', (b, id, e) => { delete UI.fbh[id]; store.set('floss.fbh', UI.fbh); return setLayout(UI.lay.filter((p) => p.id !== id)); });
on('arrange', (b, id, e) => { return openDlg({ kind: 'arrange', what: b.dataset.what }); });
// Alt+A arranges the blocks, Alt+C the chats; in either the arrows move between the cards and Enter goes to that block or chat,
// as does a card's number (1–9).
const isArr = (what) => (d) => d.kind === 'arrange' && (d.what === 'chats') === (what === 'chats');
altKey('KeyA', isArr(), () => openDlg({ kind: 'arrange' }));
altKey('KeyC', isArr('chats'), () => openDlg({ kind: 'arrange', what: 'chats' }));
nav(isArr(), '#dlg .arrs [data-act="arrgo"]', undefined, true);
nav(isArr('chats'), '#dlg .arrg [data-act="arrgo"]', undefined, true);
for (const [sel, k] of [['[data-act="arrange"]:not([data-what])', 'A'], ['#charr', 'C']]) for (const b of document.querySelectorAll(sel)) b.title += ` (${isMac ? '⌥' : 'Alt+'}${k})`;
on('arrdel', (b, id, e) => { setLayout(UI.lay.filter((p) => p.id !== id)); return openDlg(UI.dlg); });
on('arradd', (b, id, e) => { setLayout([...UI.lay, { id, col: 0 }]); collPaint(); return openDlg(UI.dlg); });
on('arrrowadd', (b, id, e) => { addRow(); return openDlg(UI.dlg); });
on('arrrowdel', (b, id, e) => { delRow(+b.dataset.i); if (UI.dlg.fold) UI.dlg.fold.splice(+b.dataset.i, 1); return openDlg(UI.dlg); });
on('arrrowfold', (b, id, e) => { const f = UI.dlg.fold || (UI.dlg.fold = []), r = +b.dataset.i; f[r] = !f[r]; return openDlg(UI.dlg); });
on('arrcoladd', (b, id, e) => { addCol(+b.dataset.i); return openDlg(UI.dlg); });
on('arrcoldel', (b, id, e) => { delCol(+b.dataset.i); return openDlg(UI.dlg); });
on('place', (b, id, e) => {
  const go = UI.dlg.go; let c = b.dataset.i;
  closeDlg();
  if (c === 'new') { addRow(); c = UI.lc - 1; }
  return go(+c);
});
on('pin', (b, id, e) => { toggleMark(UI.pins, id); store.set('floss.pins', UI.pins); return render(true); });
on('arrgo', (b, id, e) => {
  { // a card in Arrange: close it and go to that chat (its message box focused) or block
    const chat = !!b.closest('.arrg'); closeDlg();
    return chat ? goTo('chats', id) : goTo(id);
  }
});
on('lc', (b, id, e) => { return setLayout(UI.lay, [+b.dataset.n]); });
on('seg', (b, id, e) => { UI[b.dataset.k] = +b.dataset.n; store.set(`floss.${b.dataset.k}`, UI[b.dataset.k]); return render(true); });
on('theme', (b, id, e) => { { const r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; r.dataset.theme = dark ? 'light' : 'dark'; return; } });
