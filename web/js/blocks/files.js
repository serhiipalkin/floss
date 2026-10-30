// Files: the workflow's folders (the Repos rows) as a tree, as in VS Code's and WebStorm's explorer: one root per folder, folders
// first, then files, by name; a folder's entries are read when it first opens (↻ reads the opened ones again). Painted on its own,
// like the graph, so the rest of the page re-rendering keeps its scroll. A row's key is "<root>\n<path>" ("" for the root itself);
// open folders are kept in lookout.fx (key -> true; a root is open unless set false).
import { fxClick, fxStar } from './favs.js';
import { gget } from './graph.js';
import { base, wfDirs } from './repos.js';
import { on } from '../router.js';
import { curWf } from '../state.js';
import { $, I, esc, store } from '../util.js';

export const FX = { open: store.get('lookout.fx', {}), dirs: {}, sel: '', key: '' };
export const fxOpen = (k) => FX.open[k] ?? k.endsWith('\n');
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
export function fxRow(k, name, lv, dir, title) {
  const o = dir && fxOpen(k);
  return `<button class="fxr${FX.sel === k ? ' on' : ''}" role="treeitem" aria-level="${lv + 1}" data-act="fx" data-id="${esc(k)}" draggable="true" data-ref="${esc(k.replace(/\n$/, '').replace('\n', '/'))}"${dir ? ` data-dir="1" aria-expanded="${o}"` : ''} title="${esc(title)}">${'<span class="fxg"></span>'.repeat(lv)}<span class="fxc">${dir ? I('tri') : ''}</span>${fxIcon(name, dir, o)}<span class="ell">${esc(name)}</span>${fxStar(k, name, dir)}</button>${o ? fxRows(k, lv + 1) : ''}`;
}
export function fxRows(k, lv) {
  const d = FX.dirs[k];
  if (!d) { FX.dirs[k] = 1; fxLoad(k); }
  if (!d || d === 1) return fxNote('Loading…', lv);
  if (d.err) return fxNote(`Couldn't read this folder: ${d.err}`, lv, true);
  if (!d.length) return fxNote('Empty folder', lv);
  const [root, path] = k.split('\n');
  return d.map((e) => { const p = path ? `${path}/${e.n}` : e.n; return fxRow(`${root}\n${p}`, e.n, lv, e.d, `${root}/${p}`); }).join('');
}
// Repainted only when the workflow or its folders change, or (force) when a folder opens, closes or loads.
export function filesPaint(force) {
  const w = curWf(), ds = wfDirs(), key = JSON.stringify([w && w.id, ds]);
  if (!force && key === FX.key) return; FX.key = key;
  const el = $('#b-files'), top = el.scrollTop;
  $('#sort-files').innerHTML = `<span class="row" style="gap:4px"><button class="ghost" data-act="fxcollapse" title="Close every open folder" aria-label="Collapse folders">Collapse all</button><button class="ghost" data-act="fxrefresh" title="Read the open folders again" aria-label="Refresh the files">↻</button></span>`;
  el.innerHTML = !w ? `<div class="empty">The workflow's folders show here as a file tree.</div>`
    : `<div class="fxt" role="tree" aria-label="Files">${ds.map((d) => fxRow(`${d}\n`, base(d), 0, true, d)).join('')}</div>`;
  el.scrollTop = top;
  const r = FX.reveal && el.querySelector(`[data-id="${CSS.escape(FX.reveal)}"]`); // a folder opened from Favourites, once its row is loaded
  if (r) { FX.reveal = ''; r.scrollIntoView({ block: 'nearest' }); }
}

on('fx', (b, id, e) => { return fxClick(id, !!b.dataset.dir); });
on('fxrefresh', (b, id, e) => { return Object.keys(FX.dirs).forEach(fxLoad); });
on('fxcollapse', (b, id, e) => { FX.open = {}; store.set('lookout.fx', FX.open); return filesPaint(true); });
