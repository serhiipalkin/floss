// Find in files, as in WebStorm. "Find" on the Files block opens a popup that searches as you type, In project (all the workflow's
// folders) or in a Directory (starting at the folder selected in Files), with match case, whole words, regular expression and a file
// mask (GET /api/fs/grep). One row per matching line; the selected one is previewed below at its line, and clicking it again (or Enter)
// opens the file in the floating panel there. "Open in Find window" (⌘↩) keeps the search as a block of its own, id find~<time>, its
// search saved in floss.find.<id> and run again when the page loads; each click adds another block.
import { FX, fxIcon } from './files.js';
import { flash } from './chats.js';
import { openVisual } from './floating.js';
import { gget } from './graph.js';
import { base, wfDirs } from './repos.js';
import { setLayout } from '../layout.js';
import { on } from '../router.js';
import { collPaint } from '../side.js';
import { UI } from '../state.js';
import { $, I, esc, store } from '../util.js';

const OPTS = [['cs', 'Cc', 'Match case'], ['word', 'W', 'Words'], ['re', '.*', 'Regex']];
export const FD = { o: { q: '', cs: false, word: false, re: false, mo: false, mask: '*.js', scope: 'all', dir: '', ...store.get('floss.find', {}) }, r: null, sel: 0, err: '', seq: 0, t: 0 };
export const FB = {}; // find block id -> { o, r, sel, err }
const fbKey = (k) => `floss.find.${k}`;

export async function findRun(o) {
  const j = await gget(`/api/fs/grep?${new URLSearchParams({ wf: o.wf, q: o.q, dir: o.scope === 'dir' ? o.dir : '', mask: o.mo ? o.mask : '', cs: +o.cs, word: +o.word, re: +o.re })}`);
  return { ...j, rows: j.files.flatMap((f) => f.hits.map((h) => ({ root: f.root, path: f.path, ...h }))) };
}
export const findCount = (r) => r ? `${r.lines}${r.more ? '+' : ''} match${r.lines === 1 ? '' : 'es'} in ${r.files.length} file${r.files.length === 1 ? '' : 's'}` : '';
const hl = (t, m) => { let s = '', at = 0; for (const [a, b] of m) { s += `${esc(t.slice(at, a))}<mark>${esc(t.slice(a, b))}</mark>`; at = b; } return s + esc(t.slice(at)); };
const viewUrl = (x) => `/files/view?${new URLSearchParams({ root: x.root, path: x.path })}#L${x.n}`;
const dirOf = (x) => { const d = x.path.split('/').slice(0, -1).join('/'); return d ? `${base(x.root)}/${d}` : base(x.root); };
// Shows a row's file at its line in an iframe, loading it only when the URL changed (a new line of the same file just scrolls).
function preview(box, x) {
  if (!x) { box.innerHTML = ''; return; }
  const h = `<b>${esc(base(x.path))}</b> <span class="faint ell">${esc(dirOf(x))}</span>`;
  if (!box.querySelector('iframe')) box.innerHTML = `<div class="fdph ell"></div><iframe title="Preview"></iframe>`;
  box.querySelector('.fdph').innerHTML = h;
  const f = box.querySelector('iframe'), u = viewUrl(x);
  if (f.dataset.u !== u) { f.dataset.u = u; f.src = u; }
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
export function findOpen() {
  if (!UI.wf) return;
  FD.o.dir = selDir(); FD.r = null; FD.err = '';
  const o = FD.o, el = $('#fd') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'fd' }));
  el.innerHTML = `<div class="scrim" data-act="fdx"><div class="dlg fd" role="dialog" aria-modal="true" aria-label="Find in files">
    <div class="fdh"><h2>Find in files</h2><span class="muted ell" id="fdc"></span><span style="flex:1"></span><label class="chk"><input type="checkbox" id="fdmo"${o.mo ? ' checked' : ''}>File mask</label><input id="fdm" class="mono" value="${esc(o.mask)}" aria-label="File mask" placeholder="*.js, *.md"${o.mo ? '' : ' disabled'}></div>
    <div class="fdq">${I('search')}<input id="fdq" value="${esc(o.q)}" placeholder="Text to find" aria-label="Text to find" spellcheck="false">${OPTS.map(([k, t, n]) => `<button class="ghost fdo" data-act="fdopt" data-id="${k}" aria-pressed="${o[k]}" title="${n}" aria-label="${n}">${t}</button>`).join('')}</div>
    <div class="row fds"><span class="seg">${[['all', 'In project'], ['dir', 'Directory']].map(([k, n]) => `<button data-act="fdscope" data-id="${k}" aria-pressed="${o.scope === k}">${n}</button>`).join('')}</span><input id="fdd" class="mono" value="${esc(o.dir)}" aria-label="Directory" title="The folder to search, inside one of the workflow's folders"${o.scope === 'dir' ? '' : ' hidden'}></div>
    <div class="fdr" id="fdr" role="listbox" aria-label="Results"></div>
    <div class="fdp" id="fdp"></div>
    <div class="acts"><span class="faint" style="margin-right:auto">Click a selected line or press Enter to open it</span><span class="faint">⌘↩</span><button class="pri" data-act="fdwin">Open in Find window</button></div>
  </div></div>`;
  const q = $('#fdq'); q.focus(); q.select();
  fdSearch();
}
export function findClose() { const el = $('#fd'); if (el) el.innerHTML = ''; }
const fdSave = () => { const { q, cs, word, re, mo, mask, scope } = FD.o; store.set('floss.find', { q, cs, word, re, mo, mask, scope }); };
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
const lineHTML = (x, i, on, act, file) => `<button class="fdl${on ? ' on' : ''}" role="option" aria-selected="${on}" data-act="${act}" data-i="${i}" title="${esc(`${x.root}/${x.path}:${x.n}`)}">${file ? '' : `<span class="fdn">${x.n}</span>`}<span class="ell fdt">${hl(x.t, x.m)}</span>${file ? `<span class="fdf ell">${esc(base(x.path))} ${x.n}</span>` : ''}</button>`;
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
const scopeOf = (o) => `${o.scope === 'dir' ? `in ${o.dir}` : 'in project'}${o.mo && o.mask ? `, files ${o.mask}` : ''}${o.cs ? ', match case' : ''}${o.word ? ', words' : ''}${o.re ? ', regex' : ''}`;
export function findSection(k, r) {
  const o = store.get(fbKey(k), null) || { q: '' };
  FB[k] = { o, r: null, sel: 0, err: '' };
  $('#live').insertAdjacentHTML('beforeend', `<section class="panel" data-blk="${esc(k)}" aria-label="Find: ${esc(o.q)}"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}${I('search')}<h2 class="ell">Find: ${esc(o.q)}</h2><span class="cnt" id="cnt-${esc(k)}"></span><span style="flex:1"></span><button class="ghost" data-act="fbrun" title="Search again" aria-label="Search again">↻</button><button class="ghost" data-act="bclose" data-id="${esc(k)}" aria-label="Close this block" title="Close this block">×</button></header><div class="pb fbp" id="b-${esc(k)}"><div class="fbw"><div class="fbl"></div><div class="fdp fbv"></div></div></div></section>`);
  if (r) { FB[k].r = r; fbPaint(k); } else fbLoad(k);
}
// Saved Find blocks of this view get their sections back, searched again.
export function findSections() { for (const p of UI.lay) if (p.id.startsWith('find~') && !$(`#live [data-blk="${CSS.escape(p.id)}"]`)) findSection(p.id); }
async function fbLoad(k) {
  const B = FB[k];
  B.err = ''; B.r = null; fbPaint(k);
  try { B.r = await findRun(B.o); } catch (e) { B.err = e.message; }
  B.sel = 0; fbPaint(k);
}
function fbPaint(k) {
  const B = FB[k], el = $(`#b-${CSS.escape(k)}`), l = el.querySelector('.fbl'), top = l.scrollTop, rows = B.r ? B.r.rows : [];
  $(`#cnt-${CSS.escape(k)}`).textContent = findCount(B.r);
  let i = 0;
  l.innerHTML = `<div class="fbs faint ell" title="${esc(scopeOf(B.o))}">${esc(scopeOf(B.o))}</div>${B.err ? `<div class="err">${esc(B.err)}</div>` : !B.r ? '<p class="faint fdnone">Searching…</p>' : !rows.length ? '<p class="faint fdnone">Nothing found</p>'
    : B.r.files.map((f) => `<div class="fbf" title="${esc(`${f.root}/${f.path}`)}">${fxIcon(base(f.path))}<b class="ell">${esc(base(f.path))}</b><span class="faint ell">${esc(dirOf(f))}</span><span class="faint">${f.hits.length}</span></div>${f.hits.map(() => { const n = i++; return lineHTML(rows[n], n, n === B.sel, 'fbsel'); }).join('')}`).join('')}`;
  l.scrollTop = top;
  preview(el.querySelector('.fbv'), rows[B.sel]);
}

on('find', (b, id, e) => { return findOpen(); });
on('fdx', (b, id, e) => { return findClose(); });
on('fdopt', (b, id, e) => { FD.o[id] = !FD.o[id]; b.setAttribute('aria-pressed', FD.o[id]); $('#fdq').focus(); return fdSearch(); });
on('fdscope', (b, id, e) => { FD.o.scope = id; document.querySelectorAll('#fd [data-act="fdscope"]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.id === id)); $('#fdd').hidden = id !== 'dir'; $(id === 'dir' ? '#fdd' : '#fdq').focus(); return fdSearch(); });
on('fdsel', (b, id, e) => { const i = +b.dataset.i; if (i === FD.sel) { findClose(); return openRow(FD.r.rows[i]); } FD.sel = i; return fdPaint(); });
on('fdwin', (b, id, e) => { return fdWin(); });
on('fbrun', (b, id, e) => { return fbLoad(b.closest('[data-blk]').dataset.blk); });
on('fbsel', (b, id, e) => { const k = b.closest('[data-blk]').dataset.blk, B = FB[k], i = +b.dataset.i; if (i === B.sel) return openRow(B.r.rows[i]); B.sel = i; return fbPaint(k); });
