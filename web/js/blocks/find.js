// Find in files, as in WebStorm. "Find" on the Files block opens a popup that searches as you type, In project (all the workflow's
// folders) or in a Directory (starting at the folder selected in Files), with match case, whole words, regular expression and a file
// mask (GET /api/fs/grep). One row per matching line; the selected one is previewed below at its line, and clicking it again (or Enter)
// opens the file in the floating panel there. "Open in Find window" (⌘↩) keeps the search as a block of its own, id find~<time>, its
// search saved in floss.find.<id> and run again when the page loads; each click adds another block. A Find block shows its results
// as a tree, grouped as its "Group by" menu says (shared by all Find blocks, floss.findGroup), with a toolbar at its left: search
// again, settings (the popup with this block's search, which then updates this block), group by, expand all and collapse all.
import { FX, fxIcon } from './files.js';
import { flash } from './chats.js';
import { linkBtn, openVisual } from './floating.js';
import { gget } from './graph.js';
import { base, wfDirs } from './repos.js';
import { setLayout } from '../layout.js';
import { on } from '../router.js';
import { collPaint } from '../side.js';
import { UI } from '../state.js';
import { $, I, esc, store } from '../util.js';

const OPTS = [['cs', 'Cc', 'Match case'], ['word', 'W', 'Words'], ['re', '.*', 'Regex']];
const O0 = { q: '', cs: false, word: false, re: false, mo: false, mask: '*.js', scope: 'all', dir: '' };
export const FD = { o: { ...O0, ...store.get('floss.find', {}) }, k: '', r: null, sel: 0, err: '', seq: 0, t: 0 };
export const FB = {}; // find block id -> { o, r, sel, err }
const fbKey = (k) => `floss.find.${k}`;

export async function findRun(o) {
  const j = await gget(`/api/fs/grep?${new URLSearchParams({ wf: o.wf, q: o.q, dir: o.scope === 'dir' ? o.dir : '', mask: o.mo ? o.mask : '', cs: +o.cs, word: +o.word, re: +o.re })}`);
  return { ...j, rows: j.files.flatMap((f) => f.hits.map((h) => ({ root: f.root, path: f.path, ...h }))) };
}
export const findCount = (r) => r ? `${r.lines}${r.more ? '+' : ''} match${r.lines === 1 ? '' : 'es'} in ${r.files.length} file${r.files.length === 1 ? '' : 's'}` : '';
const hl = (t, m) => { let s = '', at = 0; for (const [a, b] of m) { s += `${esc(t.slice(at, a))}<mark>${esc(t.slice(a, b))}</mark>`; at = b; } return s + esc(t.slice(at)); };
const fileUrl = (x) => `/files/view?${new URLSearchParams({ root: x.root, path: x.path })}`;
const viewUrl = (x) => `${fileUrl(x)}#L${x.n}`;
const dirOf = (x) => { const d = x.path.split('/').slice(0, -1).join('/'); return d ? `${base(x.root)}/${d}` : base(x.root); };
// Shows a row's file at its line in an iframe, loading it only when the file changed (a new line of the same file just scrolls).
// Its header has Copy link (the file at that line); a Find block's preview also has Open, which shows the file at that line in the floating panel.
// No #L<n> in its URL: a fragment in a same-origin iframe scrolls the page around it too, so the line is scrolled to and marked here.
function preview(box, x, open) {
  if (!x) { box.innerHTML = ''; return; }
  const h = `<b>${esc(base(x.path))}</b> <span class="faint ell">${esc(dirOf(x))}</span>${linkBtn()}${open ? `<button class="ghost" data-act="fbopen" title="Open ${esc(base(x.path))} in the floating panel, at line ${x.n}">Open</button>` : ''}`;
  if (!box.querySelector('iframe')) {
    box.innerHTML = `<div class="fdph ell"></div><iframe title="Preview"></iframe>`;
    box.querySelector('iframe').onload = (e) => toLine(e.target);
  }
  box.querySelector('.fdph').innerHTML = h;
  const f = box.querySelector('iframe'), u = fileUrl(x);
  f.dataset.n = x.n;
  if (f.dataset.u !== u) { f.dataset.u = u; f.src = u; } else toLine(f);
}
// The preview's line, a third of the way down its code, marked as #L<n> would mark it.
function toLine(f) {
  const d = f.contentDocument, l = d && d.getElementById(`L${f.dataset.n}`), c = l && l.closest('.code');
  if (!c) return;
  d.querySelectorAll('.ln .hit').forEach((e) => e.classList.remove('hit'));
  l.classList.add('hit');
  c.scrollTop += l.getBoundingClientRect().top - c.getBoundingClientRect().top - c.clientHeight / 3;
}
function openRow(x) {
  openVisual(`fx:${x.root}\n${x.path}`);
  $('#vf iframe').src = viewUrl(x);
}

/* ---------- the popup ---------- */
// The folder Directory starts at: the one selected in Files, the selected file's folder, else the workflow's first folder.
function selDir() {
  if (!FX.sel) return wfDirs()[0] || '';
  const [root, path] = FX.sel.split('\n'), row = $(`#b-files [data-id="${CSS.escape(FX.sel)}"]`);
  const p = row && row.dataset.dir ? path : path.split('/').slice(0, -1).join('/');
  return p ? `${root}/${p}` : root;
}
// k: the Find block whose search to change (its settings), else a new search with the options used last.
export function findOpen(k) {
  if (!UI.wf) return;
  FD.k = k || ''; FD.o = k ? { ...FB[k].o } : { ...O0, ...store.get('floss.find', {}), dir: selDir() }; FD.r = null; FD.err = '';
  if (!FD.o.dir) FD.o.dir = selDir();
  const o = FD.o, el = $('#fd') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'fd' }));
  el.innerHTML = `<div class="scrim" data-act="fdx"><div class="dlg fd" role="dialog" aria-modal="true" aria-label="Find in files">
    <div class="fdh"><h2>Find in files</h2><span class="muted ell" id="fdc"></span><span style="flex:1"></span><label class="chk"><input type="checkbox" id="fdmo"${o.mo ? ' checked' : ''}>File mask</label><input id="fdm" class="mono" value="${esc(o.mask)}" aria-label="File mask" placeholder="*.js, *.md"${o.mo ? '' : ' disabled'}></div>
    <div class="fdq">${I('search')}<input id="fdq" value="${esc(o.q)}" placeholder="Text to find" aria-label="Text to find" spellcheck="false">${OPTS.map(([k, t, n]) => `<button class="ghost fdo" data-act="fdopt" data-id="${k}" aria-pressed="${o[k]}" title="${n}" aria-label="${n}">${t}</button>`).join('')}</div>
    <div class="row fds"><span class="seg">${[['all', 'In project'], ['dir', 'Directory']].map(([k, n]) => `<button data-act="fdscope" data-id="${k}" aria-pressed="${o.scope === k}">${n}</button>`).join('')}</span><input id="fdd" class="mono" value="${esc(o.dir)}" aria-label="Directory" title="The folder to search, inside one of the workflow's folders"${o.scope === 'dir' ? '' : ' hidden'}></div>
    <div class="fdr" id="fdr" role="listbox" aria-label="Results"></div>
    <div class="fdp" id="fdp"></div>
    <div class="acts"><span class="faint" style="margin-right:auto">Click a selected line or press Enter to open it</span><span class="faint">⌘↩</span><button class="pri" data-act="fdwin">${k ? 'Search in this block' : 'Open in Find window'}</button></div>
  </div></div>`;
  const q = $('#fdq'); q.focus(); q.select();
  fdSearch();
}
export function findClose() { const el = $('#fd'); if (el) el.innerHTML = ''; }
const fdSave = () => { if (FD.k) return; const { q, cs, word, re, mo, mask, scope } = FD.o; store.set('floss.find', { q, cs, word, re, mo, mask, scope }); };
// Searches after typing stops for a moment; an older search's answer is dropped.
function fdSearch(wait) {
  clearTimeout(FD.t); fdSave();
  FD.t = setTimeout(async () => {
    const n = ++FD.seq;
    try { const r = await findRun({ ...FD.o, wf: UI.wf }); if (n !== FD.seq) return; Object.assign(FD, { r, sel: 0, err: '' }); }
    catch (e) { if (n !== FD.seq) return; Object.assign(FD, { r: null, err: e.message }); }
    fdPaint();
  }, wait ? 200 : 0);
}
const lineHTML = (x, i, on, act, file, lv = 0) => `<button class="fdl${on ? ' on' : ''}" role="option" aria-selected="${on}" data-act="${act}" data-${file ? 'i' : 'id'}="${esc(i)}"${lv ? ` style="padding-left:${6 + lv * 16}px"` : ''} title="${esc(`${x.root}/${x.path}:${x.n}`)}">${file ? '' : `<span class="fdn">${x.n}</span>`}<span class="ell fdt">${hl(x.t, x.m)}</span>${file ? `<span class="fdf ell">${esc(base(x.path))} ${x.n}</span>` : ''}</button>`;
function fdPaint() {
  if (!$('#fdr')) return;
  const r = FD.r, rows = r ? r.rows : [];
  $('#fdc').textContent = findCount(r);
  $('#fdr').innerHTML = FD.err ? `<div class="err">${esc(FD.err)}</div>` : !FD.o.q ? '' : !rows.length ? '<p class="faint fdnone">Nothing found</p>'
    : rows.map((x, i) => lineHTML(x, i, i === FD.sel, 'fdsel', true)).join('');
  preview($('#fdp'), rows[FD.sel]);
  const on = $('#fdr .fdl.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function fdWin() {
  const o = { ...FD.o, wf: UI.wf };
  if (!o.q) return $('#fdq').focus();
  if (FD.k && FB[FD.k]) { const k = FD.k, B = FB[k]; store.set(fbKey(k), o); B.o = o; findClose(); fbHead(k); return fbLoad(k); }
  const k = `find~${Date.now().toString(36)}`, at = UI.lay.findIndex((p) => p.id === 'files'), lay = UI.lay.slice();
  store.set(fbKey(k), o); findClose();
  findSection(k, FD.r);
  lay.splice(at < 0 ? lay.length : at + 1, 0, { id: k, col: at < 0 ? 0 : UI.lay[at].col });
  setLayout(lay); collPaint();
  const b = $(`#live [data-blk="${CSS.escape(k)}"]`); b.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(b);
}

document.addEventListener('input', (e) => {
  const id = e.target.id;
  if (id === 'fdq') FD.o.q = e.target.value; else if (id === 'fdm') FD.o.mask = e.target.value; else if (id === 'fdd') FD.o.dir = e.target.value.trim(); else return;
  fdSearch(true);
});
document.addEventListener('change', (e) => { if (e.target.id !== 'fdmo') return; FD.o.mo = e.target.checked; $('#fdm').disabled = !FD.o.mo; fdSearch(); });
// Runs before keys.js's listener (main.js imports this module first), so the popup's keys stop here.
document.addEventListener('keydown', (e) => {
  if (!e.target.closest || !e.target.closest('#fd')) return;
  const rows = FD.r ? FD.r.rows : [];
  if (e.key === 'Escape') findClose();
  else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) fdWin();
  else if (e.key === 'Enter' && !e.isComposing && e.target.tagName === 'INPUT' && rows[FD.sel]) { findClose(); openRow(rows[FD.sel]); }
  else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rows.length) { FD.sel = (FD.sel + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length; fdPaint(); }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
});

/* ---------- Find blocks ---------- */
// Group by, as WebStorm's menu has it, keeping the ones that make sense here: the workflow's folder, the directory (flat, or as nested
// folders with Directory structure), and whether matches on the same line make one row.
const GROUPS = [['root', 'Folder', "Group by the workflow's folder"], ['dir', 'Directory', 'Group by the directory'], ['tree', 'Directory structure', 'Nested folders instead of one row per directory'], ['merge', 'Merge matches on the same line', 'One row per line rather than one per match']];
export const FG = { root: true, dir: true, tree: false, merge: true, ...store.get('floss.findGroup', {}) };
const scopeOf = (o) => `"${o.q}" ${o.scope === 'dir' ? `in ${o.dir}` : 'in project'}${o.mo && o.mask ? `, files ${o.mask}` : ''}${o.cs ? ', match case' : ''}${o.word ? ', words' : ''}${o.re ? ', regex' : ''}`;
const lineId = (x) => `${x.root}\n${x.path}\n${x.n}\n${x.m[0][0]}`;
const TOOLS = [['fbrun', 'refresh', 'Search again'], ['fbset', 'gear', 'Settings: change this search'], ['fbgrp', 'eye', 'Group by'], ['fbexp', 'expand', 'Expand all'], ['fbcol', 'collapse', 'Collapse all']];
export function findSection(k, r) {
  const o = store.get(fbKey(k), null) || { q: '' };
  FB[k] = { o, r: null, sel: '', err: '', closed: new Set(), menu: false };
  $('#live').insertAdjacentHTML('beforeend', `<section class="panel" data-blk="${esc(k)}"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}${I('search')}<h2 class="ell"></h2><span class="cnt" id="cnt-${esc(k)}"></span><span style="flex:1"></span><button class="ghost" data-act="bclose" data-id="${esc(k)}" aria-label="Close this block" title="Close this block">×</button></header><div class="pb fbp" id="b-${esc(k)}"><div class="fbw"><div class="fbt" role="toolbar" aria-label="Find tools">${TOOLS.map(([a, ic, n]) => `<button class="ghost" data-act="${a}" title="${n}" aria-label="${n}"${a === 'fbgrp' ? ' aria-haspopup="menu" aria-expanded="false"' : ''}>${I(ic)}</button>`).join('')}</div><div class="fbl" role="tree" aria-label="Results"></div><div class="fbsp" role="separator" aria-orientation="vertical" aria-label="Width of the preview" title="Drag to change the preview's width; double-click to reset" tabindex="0"></div><div class="fdp fbv"></div></div></div></section>`);
  if (PW[k]) $(`#b-${CSS.escape(k)} .fbw`).style.setProperty('--pw', `${PW[k]}px`);
  fbHead(k);
  if (r) { FB[k].r = r; fbPaint(k); } else fbLoad(k);
}
function fbHead(k) {
  const s = $(`#live [data-blk="${CSS.escape(k)}"]`), q = FB[k].o.q;
  s.setAttribute('aria-label', `Find: ${q}`); s.querySelector('h2').textContent = `Find: ${q}`;
}
// Saved Find blocks of this view get their sections back, searched again.
export function findSections() { for (const p of UI.lay) if (p.id.startsWith('find~') && !$(`#live [data-blk="${CSS.escape(p.id)}"]`)) findSection(p.id); }
async function fbLoad(k) {
  const B = FB[k];
  B.err = ''; B.r = null; fbPaint(k);
  try { B.r = await findRun(B.o); } catch (e) { B.err = e.message; }
  B.sel = ''; fbPaint(k);
}
// The results as nodes (a folder, a directory or a file, each with its kids and lines) in the order shown: folders and directories
// before files, by name. Every line is also kept by its id (B.lines), and every node's key (B.keys) for Collapse all.
function fbTree(B) {
  const top = { kids: new Map(), lines: [] };
  B.lines = {}; B.keys = [];
  const node = (p, k, kind, name, title) => { let n = p.kids.get(k); if (!n) { p.kids.set(k, n = { k, kind, name, title, kids: new Map(), lines: [] }); B.keys.push(k); } return n; };
  for (const f of B.r.files) {
    const segs = f.path.split('/'), file = segs.pop();
    let p = FG.root ? node(top, `r:${f.root}`, 'root', base(f.root), f.root) : top;
    if (FG.dir && segs.length) {
      if (FG.tree) segs.forEach((s, i) => { const d = segs.slice(0, i + 1).join('/'); p = node(p, `d:${f.root}\n${d}`, 'dir', s, `${f.root}/${d}`); });
      else p = node(p, `d:${f.root}\n${segs.join('/')}`, 'dir', FG.root ? segs.join('/') : `${base(f.root)}/${segs.join('/')}`, `${f.root}/${segs.join('/')}`);
    }
    const n = node(p, `f:${f.root}\n${f.path}`, 'file', file, `${f.root}/${f.path}`);
    if (!FG.dir) n.sub = dirOf(f).replace(FG.root ? /^[^/]*\/?/ : /^$/, '');
    n.lines = f.hits.flatMap((h) => FG.merge ? [h] : h.m.map((m) => ({ ...h, m: [m] }))).map((h) => ({ root: f.root, path: f.path, ...h }));
    for (const x of n.lines) B.lines[lineId(x)] = x;
  }
  const sort = (n) => { n.kids = [...n.kids.values()].sort((a, b) => (a.kind === 'file') - (b.kind === 'file') || a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })); n.kids.forEach(sort); n.n = n.lines.length + n.kids.reduce((t, c) => t + c.n, 0); };
  sort(top);
  const first = (n) => n.lines[0] || n.kids.map(first).find(Boolean); // the first line shown
  if (!B.lines[B.sel]) { const x = first(top); B.sel = x ? lineId(x) : ''; }
  return top;
}
function nodeHTML(B, n, lv) {
  const open = !B.closed.has(n.k), icon = n.kind === 'file' ? fxIcon(n.name) : fxIcon(n.name, true, open);
  return `<button class="fbn" role="treeitem" aria-level="${lv + 1}" aria-expanded="${open}" data-act="fbtog" data-id="${esc(n.k)}" style="padding-left:${6 + lv * 16}px" title="${esc(n.title)}"><span class="fxc">${I('tri')}</span>${icon}<span class="ell">${esc(n.name)}</span>${n.sub ? `<span class="faint ell">${esc(n.sub)}</span>` : ''}<span class="faint fbc">${n.n}</span></button>`
    + (open ? n.kids.map((c) => nodeHTML(B, c, lv + 1)).join('') + n.lines.map((x) => { const id = lineId(x); return lineHTML(x, id, id === B.sel, 'fbsel', false, lv + 1); }).join('') : '');
}
function fbPaint(k) {
  const B = FB[k], el = $(`#b-${CSS.escape(k)}`), l = el.querySelector('.fbl'), top = l.scrollTop;
  $(`#cnt-${CSS.escape(k)}`).textContent = findCount(B.r);
  const t = B.r && fbTree(B);
  l.innerHTML = `<div class="fbs ell" title="${esc(scopeOf(B.o))}">${I('search')}<span class="ell">${esc(scopeOf(B.o))}</span></div>${B.err ? `<div class="err">${esc(B.err)}</div>` : !B.r ? '<p class="faint fdnone">Searching…</p>' : !B.r.files.length ? '<p class="faint fdnone">Nothing found</p>'
    : t.kids.map((c) => nodeHTML(B, c, 0)).join('')}`;
  l.scrollTop = top;
  preview(el.querySelector('.fbv'), B.lines && B.lines[B.sel], true);
  const g = el.querySelector('[data-act="fbgrp"]'), m = el.querySelector('.fbm');
  g.setAttribute('aria-expanded', B.menu);
  if (m) m.remove();
  if (B.menu) g.insertAdjacentHTML('afterend', `<div class="fbm" role="menu" aria-label="Group by"><div class="fbmh">Group by</div>${GROUPS.map(([id, n, hint]) => `<button role="menuitemcheckbox" aria-checked="${FG[id]}" data-act="fbg" data-id="${id}" title="${hint}"${id === 'tree' && !FG.dir ? ' disabled' : ''}${id === 'merge' ? ' class="fbsep"' : ''}><span class="fbck">${FG[id] ? '✓' : ''}</span>${n}</button>`).join('')}</div>`);
}
const fbOf = (b) => b.closest('[data-blk]').dataset.blk;
// The preview's width: dragged on the line between the results and the preview, or ←/→ on it, kept per block in floss.findPw
// (at least 160px for each side); a double-click gives back the even split.
const PW = store.get('floss.findPw', {});
function pwSet(k, w, save) {
  const el = $(`#b-${CSS.escape(k)} .fbw`);
  if (w == null) { delete PW[k]; el.style.removeProperty('--pw'); }
  else { PW[k] = Math.round(Math.max(160, Math.min(el.clientWidth - 190, w))); el.style.setProperty('--pw', `${PW[k]}px`); }
  if (save) store.set('floss.findPw', PW);
}
// Drag listeners sit on the document, as in pointer.js, so a fast drag that leaves the line keeps going.
document.addEventListener('pointerdown', (e) => {
  if (!e.target.matches('.fbsp') || e.button !== 0) return;
  e.preventDefault();
  const g = e.target, k = fbOf(g), x0 = e.clientX, w0 = g.nextElementSibling.offsetWidth;
  document.body.style.cursor = 'ew-resize'; document.body.classList.add('dragging'); g.classList.add('drag');
  const move = (m) => pwSet(k, w0 - (m.clientX - x0));
  const up = () => { document.removeEventListener('pointermove', move); document.body.style.cursor = ''; document.body.classList.remove('dragging'); g.classList.remove('drag'); if (PW[k]) pwSet(k, PW[k], true); };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up, { once: true }); document.addEventListener('pointercancel', up, { once: true });
});
document.addEventListener('dblclick', (e) => { if (e.target.matches('.fbsp')) pwSet(fbOf(e.target), null, true); });
document.addEventListener('keydown', (e) => {
  if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || !e.target.matches('.fbsp')) return;
  e.preventDefault(); pwSet(fbOf(e.target), e.target.nextElementSibling.offsetWidth + (e.key === 'ArrowLeft' ? 40 : -40), true);
});
// The Group by menu closes on a click anywhere outside it.
document.addEventListener('mousedown', (e) => {
  for (const k in FB) if (FB[k].menu && !(e.target.closest && e.target.closest(`[data-blk="${CSS.escape(k)}"] .fbm, [data-blk="${CSS.escape(k)}"] [data-act="fbgrp"]`))) { FB[k].menu = false; fbPaint(k); }
});

on('find', (b, id, e) => { return findOpen(); });
on('fbset', (b, id, e) => { return findOpen(fbOf(b)); });
on('fbgrp', (b, id, e) => { const k = fbOf(b); FB[k].menu = !FB[k].menu; return fbPaint(k); });
on('fbg', (b, id, e) => { FG[id] = !FG[id]; store.set('floss.findGroup', FG); for (const k in FB) if ($(`#b-${CSS.escape(k)}`)) fbPaint(k); });
on('fbtog', (b, id, e) => { const B = FB[fbOf(b)]; if (!B.closed.delete(id)) B.closed.add(id); return fbPaint(fbOf(b)); });
on('fbexp', (b, id, e) => { FB[fbOf(b)].closed.clear(); return fbPaint(fbOf(b)); });
on('fbcol', (b, id, e) => { const B = FB[fbOf(b)]; B.closed = new Set(B.keys || []); return fbPaint(fbOf(b)); });
on('fdx', (b, id, e) => { return findClose(); });
on('fdopt', (b, id, e) => { FD.o[id] = !FD.o[id]; b.setAttribute('aria-pressed', FD.o[id]); $('#fdq').focus(); return fdSearch(); });
on('fdscope', (b, id, e) => { FD.o.scope = id; document.querySelectorAll('#fd [data-act="fdscope"]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.id === id)); $('#fdd').hidden = id !== 'dir'; $(id === 'dir' ? '#fdd' : '#fdq').focus(); return fdSearch(); });
on('fdsel', (b, id, e) => { const i = +b.dataset.i; if (i === FD.sel) { findClose(); return openRow(FD.r.rows[i]); } FD.sel = i; return fdPaint(); });
on('fdwin', (b, id, e) => { return fdWin(); });
on('fbrun', (b, id, e) => { return fbLoad(fbOf(b)); });
on('fbopen', (b, id, e) => { const B = FB[fbOf(b)]; return openRow(B.lines[B.sel]); });
on('fbsel', (b, id, e) => { const k = fbOf(b), B = FB[k]; if (id === B.sel) return openRow(B.lines[id]); B.sel = id; return fbPaint(k); });
