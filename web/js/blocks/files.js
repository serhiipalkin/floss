// Files: the workflow's folders (the Repos rows) as a tree, as in VS Code's and WebStorm's explorer: one root per folder, folders
// first, then files, by name; a folder's entries are read when it first opens (↻ reads the opened ones again). Painted on its own,
// like the graph, so the rest of the page re-rendering keeps its scroll. A row's key is "<root>\n<path>" ("" for the root itself);
// open folders are kept in floss.fx (key -> true; a root is open unless set false).
// The block can be duplicated ("files~<id>"), each copy with its own open folders (floss.fx.files~<id>), selection and speed search;
// FXS holds each one's state by block id, FX what they share: the folders read, and the block used last (find and ⌖ go to it).
import { openDlg, post } from '../dialogs.js';
import { resolvePath } from './conversation.js';
import { fxClick, fxStar } from './favs.js';
import { fileOf, fxId, openVisual } from './floating.js';
import { blkDup, closeBtn, dupBtn, gget } from './graph.js';
import { base, wfDirs } from './repos.js';
import { on } from '../router.js';
import { UI, curWf } from '../state.js';
import { $, I, copyText, esc, store } from '../util.js';

export const FX = { dirs: {}, act: '', last: 'files' }, FXS = {}, isFiles = (k) => k === 'files' || k.startsWith('files~');
export const fxKey = (k) => k === 'files' ? 'floss.fx' : `floss.fx.${k}`;
export const fxs = (k) => FXS[k] || (FXS[k] = { open: store.get(fxKey(k), {}), sel: '', key: '', q: '', reveal: '' });
export const fxSave = (k) => store.set(fxKey(k), fxs(k).open);
// The Files block find and ⌖ use: the one clicked last while it is still in this view, else the first.
export const fxBlk = () => UI.lay.some((p) => p.id === FX.last) ? FX.last : 'files';
// A file's Files key, under the workflow folder that holds it (the innermost); '' when it is in none.
export function fxKeyOf(file) {
  const d = file && wfDirs().filter((x) => file.startsWith(`${x}/`)).sort((x, y) => y.length - x.length)[0];
  return d ? `${d}\n${file.slice(d.length + 1)}` : '';
}
// The button that selects a file on show (in the floating panel or a file block) in Files.
export const fxSelBtn = (file) => `<button class="ghost" data-act="fxsel" data-file="${esc(file || '')}" title="Select this file in Files" aria-label="Select in Files"${fxKeyOf(file) ? '' : ' hidden'}>${I('locate')}</button>`;
export const fxOpen = (F, k) => F.open[k] ?? k.endsWith('\n');
export async function fxLoad(k) {
  const w = curWf(), [root, path] = k.split('\n');
  if (!w) return;
  try { FX.dirs[k] = (await gget(`/api/fs/list?${new URLSearchParams({ wf: w.id, root, path })}`)).entries; } catch (e) { FX.dirs[k] = { err: e.message }; }
  filesPaint(true);
}
export const fxNote = (t, lv, bad) => `<div class="fxn${bad ? ' bad' : ''}" style="padding-left:4px">${'<span class="fxg"></span>'.repeat(lv)}<span class="fxc"></span><span class="fxi"></span>${esc(t)}</div>`;
// File-type icons, after WebStorm's: a colored badge or mark per kind of file, matched by name (first match wins), else a plain page.
export const ftBadge = (t, bg, fg) => `<rect x="0.5" y="1.5" width="15" height="13" rx="2" fill="var(${bg})"/><text x="8" y="11" font-size="${t.length > 2 ? 5.5 : 7.5}" fill="var(${fg})">${t}</text>`;
export const ftMark = (t, c, z = 9) => `<text x="8" y="${8 + z * .36}" font-size="${z}" fill="var(${c})">${t}</text>`;
export const FT = {
  js: ftBadge('JS', '--ft-yellow', '--ft-on-yellow'),
  ts: ftBadge('TS', '--ft-blue', '--surface'),
  py: ftBadge('PY', '--ft-blue', '--surface'),
  go: ftBadge('GO', '--accent', '--surface'),
  sql: ftBadge('SQL', '--fam2', '--surface'),
  json: ftMark('{}', '--sub', 11),
  md: ftMark('M↓', '--ft-blue', 8),
  html: ftMark('&lt;/&gt;', '--ft-orange', 7.5),
  css: ftMark('#', '--ft-blue', 12),
  sh: ftMark('&gt;_', '--ok', 8.5),
  yml: `<path d="M3 1.5h7l3 3v10H3z" fill="none" stroke="var(--bad)" stroke-width="1.2" stroke-linejoin="round"/>${ftMark('Y', '--bad', 7)}`,
  ignore: `<circle cx="8" cy="8" r="6" fill="none" stroke="var(--muted)" stroke-width="1.3"/><path d="M3.8 12.2 12.2 3.8" stroke="var(--muted)" stroke-width="1.3"/>`,
  text: `<path d="M3 4h10M3 7h10M3 10h10M3 13h6" stroke="var(--muted)" stroke-width="1.3" stroke-linecap="round"/>`,
  lock: `<rect x="3" y="7" width="10" height="7.5" rx="1.5" fill="var(--muted)"/><path d="M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2" fill="none" stroke="var(--muted)" stroke-width="1.4"/>`,
  img: `<rect x="1.5" y="2.5" width="13" height="11" rx="1.5" fill="none" stroke="var(--fam4)" stroke-width="1.2"/><circle cx="5.5" cy="6" r="1.3" fill="var(--fam4)"/><path d="m2 13 4-4 3 3 2-2 3.5 3.5" fill="none" stroke="var(--fam4)" stroke-width="1.2"/>`,
  git: `<path d="M8 1 15 8 8 15 1 8z" fill="var(--ft-orange)"/><circle cx="8" cy="5.5" r="1.3" fill="var(--surface)"/><circle cx="8" cy="10.5" r="1.3" fill="var(--surface)"/><path d="M8 5.5v5" stroke="var(--surface)" stroke-width="1.2"/>`,
  docker: `<path d="M1 8.5h12.5c0 3.2-2.8 5.5-6.2 5.5C3.8 14 1.4 11.8 1 8.5z" fill="var(--ft-blue)"/><path d="M3 5h2.4v2.4H3zM6 5h2.4v2.4H6zM9 5h2.4v2.4H9zM6 2h2.4v2.4H6z" fill="var(--ft-blue)"/>`,
  eslint: `<path d="M8 1 14 4.5v7L8 15 2 11.5v-7z" fill="none" stroke="var(--sub)" stroke-width="1.4"/><path d="M8 4.8 10.8 6.4v3.2L8 11.2 5.2 9.6V6.4z" fill="var(--sub)"/>`,
};
export const FT_BY = [
  [/^\.(git|docker|npm|prettier|eslint)ignore$/, 'ignore'], [/^\.gitlab-ci\.ya?ml$|^\.git(attributes|modules)$/, 'git'],
  [/^dockerfile|^docker-compose|^compose\.ya?ml$/i, 'docker'], [/^eslint\.config\.|^\.eslintrc/, 'eslint'], [/\.lock$/, 'lock'],
  [/\.(js|mjs|cjs|jsx)$/, 'js'], [/\.(ts|mts|cts|tsx)$/, 'ts'], [/\.(json|jsonc|jsonl)$/, 'json'], [/\.(md|mdx)$/i, 'md'],
  [/\.ya?ml$/, 'yml'], [/\.(html?|xml|vue|svelte)$/, 'html'], [/\.(css|scss|sass|less)$/, 'css'],
  [/\.(sh|zsh|bash|fish)$|^\.(zshrc|bashrc|zprofile|profile)$/, 'sh'], [/\.(png|jpe?g|gif|webp|svg|ico|bmp)$/i, 'img'],
  [/\.py$/, 'py'], [/\.go$/, 'go'], [/\.sql$/, 'sql'], [/^\.|\.(txt|env|ini|conf|cfg|toml|log)$|^(Procfile|LICENSE|Makefile)$/, 'text'],
];
export function fxIcon(name, dir, o) {
  if (dir) return o ? `<span class="fxi">${I('fopen')}</span>` : `<span class="fxi fill">${I('folder')}</span>`;
  const t = FT_BY.find(([re]) => re.test(name));
  return t ? `<span class="fxi"><svg class="ft" viewBox="0 0 16 16" aria-hidden="true">${FT[t[1]]}</svg></span>` : `<span class="fxi">${I('doc')}</span>`;
}
// A row's name with the speed search's text marked, when it has it (any case).
const fxHit = (F, n) => {
  const i = F.q ? n.toLowerCase().indexOf(F.q.toLowerCase()) : -1, j = i + F.q.length;
  return i < 0 ? esc(n) : `${esc(n.slice(0, i))}<mark>${esc(n.slice(i, j))}</mark>${esc(n.slice(j))}`;
};
export function fxRow(F, k, name, lv, dir, title) {
  const o = dir && fxOpen(F, k);
  return `<button class="fxr${F.sel === k ? ' on' : ''}" role="treeitem" aria-level="${lv + 1}" data-act="fx" data-id="${esc(k)}" draggable="true" data-ref="${esc(k.replace(/\n$/, '').replace('\n', '/'))}"${dir ? ` data-dir="1" aria-expanded="${o}"` : ''} title="${esc(title)}">${'<span class="fxg"></span>'.repeat(lv)}<span class="fxc">${dir ? I('tri') : ''}</span>${fxIcon(name, dir, o)}<span class="ell">${fxHit(F, name)}</span>${dir ? `<span class="fxcp" data-act="fxnew" data-dir="" data-at="${esc(k)}" title="New file in this folder">${I('filenew')}</span><span class="fxcp" data-act="fxnew" data-dir="1" data-at="${esc(k)}" title="New folder in this folder">${I('foldernew')}</span><span class="fxcp" data-act="fxterm" data-at="${esc(k)}" title="Open a terminal in this folder">${I('terminal')}</span>` : `<span class="fxcp" data-act="vopen" data-id="${esc(`fh:${k}`)}" title="Show this file's git history">${I('clock')}</span>`}<span class="fxcp" data-act="fxcopy" data-path="${esc(title)}" title="Copy the full path">${I('copy')}</span>${fxStar(k, name, dir)}</button>${o ? fxRows(F, k, lv + 1) : ''}`;
}
export function fxRows(F, k, lv) {
  const d = FX.dirs[k];
  if (!d) { FX.dirs[k] = 1; fxLoad(k); }
  if (!d || d === 1) return fxNote('Loading…', lv);
  if (d.err) return fxNote(`Couldn't read this folder: ${d.err}`, lv, true);
  if (!d.length) return fxNote('Empty folder', lv);
  const [root, path] = k.split('\n');
  return d.map((e) => { const p = path ? `${path}/${e.n}` : e.n; return fxRow(F, `${root}\n${p}`, e.n, lv, e.d, `${root}/${p}`); }).join('');
}
// Repainted only when the workflow or its folders change, or (force) when a folder opens, closes or loads; without k, every Files block.
export function filesPaint(force, k) {
  if (!k) return void document.querySelectorAll('#live [data-blk]').forEach((b) => isFiles(b.dataset.blk) && filesPaint(force, b.dataset.blk));
  const F = fxs(k), w = curWf(), ds = wfDirs(), key = JSON.stringify([w && w.id, ds]);
  if (!force && key === F.key) return; if (key !== F.key) F.q = ''; F.key = key;
  const el = document.getElementById(`b-${k}`), top = el.scrollTop;
  document.getElementById(`sort-${k}`).innerHTML = `<span class="row" style="gap:4px"><button class="ghost" data-act="find" style="display:inline-flex;align-items:center;gap:4px" title="Find text in the workflow's files" aria-label="Find in files"${w ? '' : ' disabled'}>${I('search')}Find</button><button class="ghost" data-act="fxnew" data-dir="" title="Make a file in the selected folder" aria-label="New file"${w ? '' : ' disabled'}>${I('filenew')}</button><button class="ghost" data-act="fxnew" data-dir="1" title="Make a folder in the selected folder" aria-label="New folder"${w ? '' : ' disabled'}>${I('foldernew')}</button><button class="ghost" data-act="fxopen" title="Open a file by its path, wherever it is, in the floating panel">Open</button><button class="ghost" data-act="fxcollapse" title="Close every open folder" aria-label="Collapse folders">Collapse all</button><button class="ghost" data-act="fxrefresh" title="Read the open folders again" aria-label="Refresh the files">↻</button>${dupBtn('fxdup', 'to open other folders side by side')}${k === 'files' ? '' : closeBtn(k)}</span>`;
  el.innerHTML = !w ? `<div class="empty">The workflow's folders show here as a file tree.</div>`
    : `${F.q ? `<div class="fxq"><span role="status">${I('search')}${esc(F.q)}</span></div>` : ''}<div class="fxt" role="tree" aria-label="Files">${ds.map((d) => fxRow(F, `${d}\n`, base(d), 0, true, d)).join('')}</div>`;
  el.scrollTop = top;
  if (F.q) el.querySelector('.fxq span').classList.toggle('none', !el.querySelector('.fxr mark'));
  const r = F.reveal && el.querySelector(`[data-id="${CSS.escape(F.reveal)}"]`); // a folder opened from Favourites, once its row is loaded
  if (r) { F.reveal = ''; r.scrollIntoView({ block: 'nearest' }); }
}
// A Files copy's section, like the one main.js makes for Files; copies saved in this view's layout get theirs back.
export function filesSection(k) {
  $('#live').insertAdjacentHTML('beforeend', `<section class="panel" data-blk="${esc(k)}" aria-label="Files"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}${I('doc')}<h2>Files</h2><span class="cnt" id="cnt-${esc(k)}"></span><span style="flex:1"></span><span id="sort-${esc(k)}"></span></header><div class="pb" id="b-${esc(k)}"></div></section>`);
  filesPaint(true, k);
}
export function filesSections() { for (const p of UI.lay) if (p.id.startsWith('files~') && !$(`#live [data-blk="${CSS.escape(p.id)}"]`)) filesSection(p.id); }
// The copy starts with the same folders open, right below the block it came from.
export function filesDup(k) {
  const c = `files~${Date.now().toString(36)}`;
  store.set(fxKey(c), fxs(k).open);
  blkDup(k, c, filesSection);
}

// New file and New folder make it in the folder whose row icon was clicked, else the selected folder (a selected file's folder), else the first root.
const blkOf = (b) => b.closest('[data-blk]').dataset.blk;
on('fx', (b, id, e) => { return fxClick(blkOf(b), id, !!b.dataset.dir); });
on('fxrefresh', (b, id, e) => { return Object.keys(FX.dirs).forEach(fxLoad); });
on('fxcopy', (b, id, e) => copyText(b, b.dataset.path));
// Roots are open unless set false, so closing every folder sets each one false.
on('fxcollapse', (b, id, e) => { const k = blkOf(b); fxs(k).open = Object.fromEntries(wfDirs().map((d) => [`${d}\n`, false])); fxSave(k); return filesPaint(true, k); });
on('fxnew', (b, id, e) => {
  const k = blkOf(b), F = fxs(k), r = F.sel && document.getElementById(`b-${k}`).querySelector(`[data-id="${CSS.escape(F.sel)}"]`), ds = wfDirs();
  let [root, path] = b.dataset.at ? b.dataset.at.split('\n') : r ? F.sel.split('\n') : [ds[0], ''];
  if (!b.dataset.at && r && !r.dataset.dir) path = path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '';
  openDlg({ kind: 'fxnew', blk: k, root, path, dir: !!b.dataset.dir });
});
on('fxopen', () => openDlg({ kind: 'fxopen' }));
// Called by the Open dialog's OK: shows the file at a pasted path (quotes and file:// dropped, ":line" kept) in the floating panel.
export async function fxOpenPath(raw) {
  raw = raw.replace(/^(['"`])(.*)\1$/, '$2').replace(/^file:\/\//, '');
  const r = raw && resolvePath(raw);
  if (!r) throw new Error('Paste a path first.');
  const id = fxId(r.full), res = await fetch(fileOf(id).url);
  if (!res.ok) throw new Error(`No file at ${r.full}`);
  openVisual(id, { line: +r.line.slice(1).split('-')[0] || 0 });
}
// Called by the dialog's OK: makes the entry, then opens its folder and selects it.
export async function fxCreate(d, name) {
  await post('/api/fs/create', { wf: curWf().id, root: d.root, path: d.path, name, dir: d.dir });
  const pk = `${d.root}\n${d.path}`, F = fxs(d.blk);
  F.open[pk] = true; fxSave(d.blk); F.sel = F.reveal = `${d.root}\n${d.path ? `${d.path}/` : ''}${name}`;
  fxLoad(pk);
}
on('fxterm', (b, id, e) => { const [root, path] = b.dataset.at.split('\n'); return post('/api/fs/terminal', { wf: curWf().id, root, path }); });
on('fxdup', (b, id, e) => { return filesDup(blkOf(b)); });

// Speed search, as in WebStorm: typing while the block is active (clicked or focused last) searches the rows on show, so open folders
// only; matches are marked and the selection moves to the first one from it. ↑/↓ step through the matches, Enter opens the selected
// row, Backspace edits, Esc or a click outside the block ends it. Runs before keys.js's listener, so its keys stop there.
function fxSeek(k, d) { // 0: keep the selection if it matches, else the next match; 1 or -1: the next or previous match, wrapping
  const F = fxs(k), rows = [...document.getElementById(`b-${k}`).querySelectorAll('.fxr')], hits = rows.filter((r) => r.querySelector('mark')), i = rows.findIndex((r) => r.dataset.id === F.sel);
  const h = d < 0 ? hits.findLast((r) => rows.indexOf(r) < i) || hits.at(-1) : hits.find((r) => d ? rows.indexOf(r) > i : rows.indexOf(r) >= i) || hits[0];
  if (h) { F.sel = F.reveal = h.dataset.id; filesPaint(true, k); }
}
const fxFind = (k, q) => { fxs(k).q = q; filesPaint(true, k); if (q) fxSeek(k, 0); };
const fxActive = (e) => {
  const b = e.target.closest && e.target.closest('[data-blk]'), k = b && isFiles(b.dataset.blk) ? b.dataset.blk : '';
  if (FX.act && FX.act !== k && FXS[FX.act] && FXS[FX.act].q) fxFind(FX.act, '');
  FX.act = k; if (k) FX.last = k;
};
document.addEventListener('mousedown', fxActive);
document.addEventListener('focusin', fxActive);
document.addEventListener('keydown', (e) => {
  const b = FX.act, el = b && document.getElementById(`b-${b}`);
  if (!el || UI.dlg || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || !el.offsetParent || e.target.closest('input, textarea, select, [contenteditable]')) return;
  const F = fxs(b), k = e.key, q = F.q;
  if (k.length === 1 && (q || k !== ' ')) fxFind(b, q + k);
  else if (k === 'Backspace' && q) fxFind(b, q.slice(0, -1));
  else if (k === 'Escape' && q) fxFind(b, '');
  else if ((k === 'ArrowDown' || k === 'ArrowUp') && q) fxSeek(b, k === 'ArrowDown' ? 1 : -1);
  else if (k === 'Enter' && q && F.sel) { const r = el.querySelector(`[data-id="${CSS.escape(F.sel)}"]`), s = F.sel; fxFind(b, ''); if (r) fxClick(b, s, !!r.dataset.dir); }
  else return;
  e.preventDefault(); e.stopImmediatePropagation();
});
