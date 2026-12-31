import { ago } from './docs.js';
import { fileBlock } from './fileblock.js';
import { blockOf } from '../fbtabs.js';
import { fxKeyOf } from './files.js';
import { pickPlace } from '../layout.js';
import { base, foldersOf } from './repos.js';
import { post } from '../dialogs.js';
import { on } from '../router.js';
import { S, UI } from '../state.js';
import { $, I, copyText, esc, store } from '../util.js';

const VF0 = { x: null, y: 72, w: 760, h: 540 };
export const VF = { ...VF0, ...store.get('floss.vf', {}) };
export let vfFitted = null; // the size vfFit gave it; only a different size is the user's own resize
export function vfFit() {
  const p = $('#vf'), W = innerWidth, H = innerHeight, w = Math.min(VF.w, W - 16), h = Math.min(VF.h, H - 16);
  vfFitted = { w, h };
  Object.assign(p.style, { width: `${w}px`, height: `${h}px`, left: `${Math.max(8, Math.min(VF.x ?? (W - w) / 2, W - w - 8))}px`, top: `${Math.max(8, Math.min(VF.y, H - h - 8))}px` });
}
// A visual, a doc, or an image attached in a chat ("img:" + its name) by id, with the page that shows it.
export function fileOf(id) {
  if (id.startsWith('img:')) return { title: 'Attached image', url: `/images/${encodeURIComponent(id.slice(4))}`, ic: 'image' };
  if (id.startsWith('df:')) { const [repo, path] = id.slice(3).split('\n'); const r = S.repos.find((x) => x.id === repo); return { title: `${base(path)} · diff`, url: `/files/diff?${new URLSearchParams({ repo, path })}`, ic: 'pen', file: r && `${r.top}/${path}` }; } // a Changed files row's diff
  if (id.startsWith('task:')) { const [ag, tid] = id.slice(5).split('\n'), t = ((S.agents[ag] || {}).bg || []).find((x) => x.id === tid); return { title: `${t ? t.desc : 'Background task'} · ${ag}`, url: `/tasks/${encodeURIComponent(ag)}/${encodeURIComponent(tid)}`, ic: 'terminal' }; } // an agent's background shell
  if (id.startsWith('fx:')) { const [root, path] = id.slice(3).split('\n'); return { title: base(path), url: `/files/view?${new URLSearchParams({ root, path })}`, ic: 'doc', file: `${root}/${path}` }; } // a file from the Files block
  if (id.startsWith('fh:')) { const [root, path] = id.slice(3).split('\n'); return { title: `${base(path)} · history`, url: `/files/history?${new URLSearchParams({ root, path })}`, ic: 'clock', file: `${root}/${path}` }; } // a file's git history
  const n = S.notes.find((x) => x.id === id); if (n) return { ...n, url: `/notes/${id}`, ic: 'pen' }; // a note, from the Notes block
  const v = S.visuals.find((x) => x.id === id), d = !v && S.docs.find((x) => x.id === id), t = !v && !d && S.templates.find((x) => x.id === id);
  return v ? { ...v, url: `/visuals/${id}`, ic: 'eye' } : d ? { ...d, url: `/docs/${id}`, ic: 'doc' } : t ? { ...t, title: t.name, url: `/templates/${id}`, ic: 'tpl' } : null;
}
// The companion never rewrites a page: an update is a new file with a version suffix (layout.html, layout-v2.html, …), so Floss
// shows those as one visual, its newest version, with the others a pick away in the panel's version list.
const verKey = (v) => v.file.replace(/-v\d+\.html$/, '.html');
export const verOf = (v) => +((v.file.match(/-v(\d+)\.html$/) || [])[1] || 1);
export const versions = (v, l = S.visuals) => l.filter((x) => verKey(x) === verKey(v)).sort((a, b) => verOf(b) - verOf(a) || b.t - a.t);
export const latest = (v) => versions(v)[0] || v;
const verIds = (id) => { const v = S.visuals.find((x) => x.id === id); return v ? versions(v).map((x) => x.id) : [id]; };
// A visual's pin and archive cover all its versions: set on one, they hold for its newest; cleared, they come off every version.
export const marked = (m, id) => verIds(id).some((x) => m[x]);
// A mark's value on any version (pins: true for this workflow's views, 'wfs' for the project's workflows, 'all' for every project).
export const markOf = (m, id) => verIds(id).map((x) => m[x]).find(Boolean);
export function setMark(m, id, v) { verIds(id).forEach((x) => delete m[x]); if (v) m[id] = v; }
export function toggleMark(m, id) { const ids = verIds(id); if (ids.some((x) => m[x])) ids.forEach((x) => delete m[x]); else m[id] = true; }
// Tabs: whatever opens in the panel stays open as a tab until closed ([{ id, f: its iframe }], in opening order; shown is the one
// on show). Each tab keeps its own iframe, so going back to one keeps its scroll and state. The strip shows once there are two.
const TABS = [];
let shown = null;
const tabOf = (id) => TABS.find((t) => t.id === id);
export const vfFrame = () => { const t = tabOf(shown); return t && t.f; };
// A visual opens at its newest version; pick (from the version list) opens the one asked for, line a file at that line.
// What a tab already shows (a visual: any version of it) opens in that tab.
export function openVisual(id, { pick = false, line = 0 } = {}) {
  const vis = !pick && S.visuals.find((x) => x.id === id); if (vis) id = latest(vis).id;
  const v = fileOf(id), src = v && v.url + (line ? `#L${line}` : '');
  if (!v) return;
  let t = TABS.find((x) => x.id === id || verIds(x.id).includes(id));
  if (!t) {
    t = { id, f: document.createElement('iframe') }; TABS.push(t);
    t.f.onload = () => fileLinks(t.f); $('#vf').append(t.f); t.f.src = src;
  } else if (t.id !== id || line) { t.id = id; t.f.src = src; }
  show(id);
}
function show(id) {
  const t = tabOf(id), v = fileOf(id) || { title: 'No longer there', ic: 'doc' }, p = $('#vf');
  shown = id; TABS.forEach((x) => { x.f.hidden = x !== t; });
  t.f.title = v.title;
  p.querySelector('header svg').outerHTML = I(v.ic);
  $('#vf h2').textContent = v.title; $('#vft').textContent = v.t ? ago(v.t) : '';
  p.querySelectorAll('[data-act="vwin"],[data-act="vblock"]').forEach((b) => { b.dataset.id = id; });
  const ed = p.querySelector('[data-act="vedit"]'); // files, docs, visuals and diffs open in the editor; images and templates don't
  ed.hidden = p.querySelector('[data-act="veditor"]').hidden = !v.file || id.startsWith('img:'); ed.dataset.file = v.file || '';
  const hs = p.querySelector('.vfhist'), r = id.startsWith('df:') && S.repos.find((x) => x.id === id.slice(3).split('\n')[0]); // a file or a diff: its history
  hs.hidden = !id.startsWith('fx:') && !r; hs.dataset.id = r ? `fh:${r.top}\n${id.slice(3).split('\n')[1]}` : `fh:${id.slice(3)}`;
  const fp = $('#vfp'); fp.hidden = !ed.dataset.file; fp.dataset.path = ed.dataset.file; delete fp.dataset.tt; // the path, cut from the left (rtl) so the file name stays; LRM keeps the leading / in place; a click copies it
  fp.title = 'Copy path'; fp.textContent = `\u200e${ed.dataset.file}`;
  const fs = p.querySelector('[data-act="fxsel"]'); fs.dataset.file = v.file || ''; fs.hidden = !fxKeyOf(v.file); // a file in a workflow folder: select it in Files
  ed.title = `Open ${v.title.replace(/ · diff$/, '')} in ${(S.editor || 'the editor').split(/\s/)[0]} to edit it`;
  verPaint(); tabsPaint();
  p.classList.toggle('ondlg', !!UI.dlg); // opened from a dialog (a template's preview): over it, so the dialog stays open underneath
  fold(false); // showing a page is wanting to see it
  if (p.hidden) { p.hidden = false; vfFit(); }
}
function tabsPaint() {
  const s = $('#vf .vftabs');
  s.hidden = TABS.length < 2;
  s.innerHTML = TABS.map((t) => {
    const v = fileOf(t.id) || { title: 'No longer there', ic: 'doc' };
    return `<div class="vftab" role="presentation"><button class="ghost" role="tab" aria-selected="${t.id === shown}" data-act="vtab" data-id="${esc(t.id)}" title="${esc(v.title)}">${I(v.ic)}<span class="ell">${esc(v.title)}</span></button><button class="ghost" data-act="vtabx" data-id="${esc(t.id)}" aria-label="Close ${esc(v.title)}" title="Close this tab">×</button></div>`;
  }).join('');
}
// Closing the last tab closes the panel; closing the one on show shows the next (else the one before).
export function closeTab(id) {
  const i = TABS.findIndex((t) => t.id === id);
  if (i < 0) return;
  TABS.splice(i, 1)[0].f.remove();
  if (!TABS.length) return closeVisual();
  if (shown === id) show(TABS[Math.min(i, TABS.length - 1)].id); else tabsPaint();
}
// The panel's version list, when the visual it shows has more than one: newest first.
function verPaint() {
  const sel = $('#vf [data-vver]'), v = S.visuals.find((x) => x.id === shown), vs = v ? versions(v) : [];
  sel.hidden = vs.length < 2;
  sel.innerHTML = vs.map((x, i) => `<option value="${x.id}"${x.id === shown ? ' selected' : ''}>v${verOf(x)}${i ? ` · ${ago(x.t)}` : ' (latest)'}</option>`).join('');
}
export const pickVersion = (id) => openVisual(id, { pick: true });
// A file on show that changed reloads, in the panel and in its block. A visual tab on its newest version switches to a newer one when
// it lands; one on a version picked from the list stays.
export function filesSeen(prev, next, kind) {
  for (const n of next) {
    const o = prev.find((x) => x.id === n.id);
    if (o && o.t !== n.t) document.querySelectorAll(`#vf iframe[src$="/${kind}/${n.id}"], #live iframe[data-fid="${n.id}"]`).forEach((f) => { f.src = f.src; });
  }
  if ($('#vf').hidden || kind !== 'visuals') return;
  for (const t of TABS) {
    const was = prev.find((x) => x.id === t.id), now = was && latest(was);
    if (!was || versions(was, prev)[0].id !== t.id || now.id === t.id) continue;
    if (shown === t.id) shown = now.id;
    t.id = now.id; t.f.src = fileOf(now.id).url;
  }
  show(shown);
}
// A file from a folder or a diff has no snapshot entry to say it changed (a git pull, an editor): every 2 s while the page is in view
// each one on show asks for its version (GET /api/fs/stat, same query as its page) and reloads, in the panel and in its block, when it differs.
setInterval(async () => {
  if (document.hidden) return;
  for (const f of document.querySelectorAll('#vf iframe, #live [data-blk^="f:"] iframe')) {
    const u = new URL(f.src || 'about:blank', location.href);
    if (!/^\/files\/(view|diff|history)$/.test(u.pathname)) continue;
    const r = await fetch(`/api/fs/stat${u.search}`).then((x) => (x.ok ? x.json() : null), () => null);
    if (!r) continue;
    if (f.dataset.ver !== undefined && f.dataset.ver !== r.v) f.contentWindow.location.reload();
    f.dataset.ver = r.v;
  }
}, 2000);
// Any local file as a Files id: under the deepest workflow folder that holds it, else under its own folder.
export function fxId(file) {
  const root = [...new Set([S.repo, ...S.workflows.flatMap(foldersOf)])].filter((r) => r && file.startsWith(r + '/')).sort((x, y) => y.length - x.length)[0] || file.slice(0, file.lastIndexOf('/')) || '/';
  return `fx:${root}\n${file.slice(root.length + 1)}`;
}
// A page's links to files (vscode://file/<path>[:line[:col]], as the companion writes them) show the file in the floating panel
// instead of opening VS Code: under its workflow folder when it is in one, else under its own folder; modified clicks still go to VS Code.
export function fileLinks(f) {
  const d = f.contentDocument;
  if (d) d.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="vscode://file/"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const [, file, n] = decodeURIComponent(a.getAttribute('href').slice('vscode://file'.length)).match(/^(.+?)(?::(\d+))?(?::\d+)?$/);
    e.preventDefault();
    openVisual(fxId(file), { line: +n || 0 });
  });
}
// Copy link: the address of the page a preview shows (the floating panel, a file block, a Find preview at its line), to open in a browser.
export const linkBtn = () => `<button class="ghost" data-act="linkcopy" title="Copy a link to this page" aria-label="Copy link">${I('link')}</button>`;
export function closeVisual() { $('#vf').hidden = true; fold(false); shown = null; TABS.splice(0).forEach((t) => t.f.remove()); }
// Each workflow has its own panel: its tabs and the one on show, kept in memory with their iframes (hidden, so each keeps its scroll
// and state), whether it was collapsed, and its place and size (floss.vf, per workflow). Switching hides the one left and brings back the one shown, if it had any.
const byWf = {};
export function swapPanel(from, to) {
  if (from) { byWf[from] = { tabs: TABS.splice(0), shown, folded: $('#vf').classList.contains('folded') }; byWf[from].tabs.forEach((t) => { t.f.hidden = true; }); }
  $('#vf').hidden = true; fold(false); shown = null;
  Object.assign(VF, VF0, store.get('floss.vf', {}));
  const s = byWf[to]; delete byWf[to];
  if (s && s.tabs.length) { TABS.push(...s.tabs); show(s.shown); fold(s.folded); } // coming back is not showing a page: collapsed stays so
}
// Its own window is named after the file, so opening it again reloads that window and brings it to the front.
export function popVisual(id) { const v = fileOf(id), w = v && window.open(v.url, `floss-visual-${id}`); if (w) w.focus(); }

on('vopen', (b, id, e) => { return openVisual(id); });
on('vimg', (b, id, e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); return openVisual(id); // modified clicks still open a tab
});
on('vwin', (b, id, e) => { return popVisual(id); });
on('vvers', (b, id, e) => { openVisual(id); const s = $('#vf [data-vver]'); s.focus(); try { s.showPicker(); } catch {} });
on('linkcopy', (b, id, e) => { const f = b.closest('#vf') ? vfFrame() : b.closest('.fdp, section').querySelector('iframe:not([hidden])'), u = new URL(f.src); if (f.dataset.n) u.hash = `L${f.dataset.n}`; return copyText(b, u.href); });
// Collapsed, the panel shows only its header and tabs, to make room for what is below it for a moment. Not kept: closing or showing a page expands it.
function fold(on) {
  const p = $('#vf'), b = p.querySelector('[data-act="vfold"]');
  p.classList.toggle('folded', on);
  b.innerHTML = I(on ? 'expand' : 'collapse');
  b.title = on ? 'Expand the panel' : 'Collapse to its header, to see what is below';
  b.setAttribute('aria-label', on ? 'Expand this panel' : 'Collapse this panel');
}
on('vfold', (b, id, e) => { return fold(!$('#vf').classList.contains('folded')); });
on('vclose', (b, id, e) => { return closeVisual(); });
// A file that isn't in a block yet asks which column to go to first.
on('vblock', (b, id, e) => {
  const v = fileOf(id), go = (col) => { if (b.dataset.move) closeTab(id); return fileBlock(id, col); };
  return v && !blockOf(UI.lay, id) ? pickPlace(`“${v.title}”`, go) : go();
});
// Refresh: the tab on show reloads where it is scrolled; a visual on an older version than its newest switches to the newest instead.
on('vrefresh', (b, id, e) => {
  const v = S.visuals.find((x) => x.id === shown);
  if (v && latest(v).id !== shown) return openVisual(shown);
  vfFrame().contentWindow.location.reload();
});
on('vtab', (b, id, e) => { return show(id); });
on('vtabx', (b, id, e) => { return closeTab(id); });
on('vedit', (b, id, e) => { return post('/api/edit', { file: b.dataset.file }).then(() => { $('#vft').textContent = `Opened in ${S.editor.split(/\s/)[0]}`; }, (e) => { $('#vft').textContent = e.message; }); });
