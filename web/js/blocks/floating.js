import { ago } from './docs.js';
import { fileBlock } from './fileblock.js';
import { base } from './repos.js';
import { post } from '../dialogs.js';
import { on } from '../router.js';
import { S, UI } from '../state.js';
import { $, I, copyText, store } from '../util.js';

export const VF = store.get('floss.vf', { x: null, y: 72, w: 760, h: 540 });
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
  if (id.startsWith('fx:')) { const [root, path] = id.slice(3).split('\n'); return { title: base(path), url: `/files/view?${new URLSearchParams({ root, path })}`, ic: 'doc', file: `${root}/${path}` }; } // a file from the Files block
  const n = S.notes.find((x) => x.id === id); if (n) return { ...n, url: `/notes/${id}`, ic: 'pen' }; // a note, from the Notes block
  const v = S.visuals.find((x) => x.id === id), d = !v && S.docs.find((x) => x.id === id), t = !v && !d && S.templates.find((x) => x.id === id);
  return v ? { ...v, url: `/visuals/${id}`, ic: 'eye' } : d ? { ...d, url: `/docs/${id}`, ic: 'doc' } : t ? { ...t, title: t.name, url: `/templates/${id}`, ic: 'tpl' } : null;
}
export function openVisual(id) {
  const v = fileOf(id), p = $('#vf');
  if (!v) return;
  p.querySelector('header svg').outerHTML = I(v.ic);
  $('#vf h2').textContent = v.title; $('#vft').textContent = v.t ? ago(v.t) : '';
  p.querySelectorAll('[data-act="vwin"],[data-act="vblock"]').forEach((b) => { b.dataset.id = id; });
  p.querySelector('iframe').src = v.url;
  const ed = p.querySelector('[data-act="vedit"]'); // files, docs, visuals and diffs open in the editor; images and templates don't
  ed.hidden = p.querySelector('[data-act="veditor"]').hidden = !v.file || id.startsWith('img:'); ed.dataset.file = v.file || '';
  ed.title = `Open ${v.title.replace(/ · diff$/, '')} in ${(S.editor || 'the editor').split(/\s/)[0]} to edit it`;
  p.classList.toggle('ondlg', !!UI.dlg); // opened from a dialog (a template's preview): over it, so the dialog stays open underneath
  if (p.hidden) { p.hidden = false; vfFit(); }
}
// Copy link: the address of the page a preview shows (the floating panel, a file block, a Find preview at its line), to open in a browser.
export const linkBtn = () => `<button class="ghost" data-act="linkcopy" title="Copy a link to this page" aria-label="Copy link">${I('link')}</button>`;
export function closeVisual() { const p = $('#vf'); p.hidden = true; p.querySelector('iframe').src = 'about:blank'; }
// Its own window is named after the file, so opening it again reloads that window and brings it to the front.
export function popVisual(id) { const v = fileOf(id), w = v && window.open(v.url, `floss-visual-${id}`); if (w) w.focus(); }

on('vopen', (b, id, e) => { return openVisual(id); });
on('vimg', (b, id, e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); return openVisual(id); // modified clicks still open a tab
});
on('vwin', (b, id, e) => { return popVisual(id); });
on('linkcopy', (b, id, e) => { const f = b.closest('.fdp, section').querySelector('iframe'), u = new URL(f.src); if (f.dataset.n) u.hash = `L${f.dataset.n}`; return copyText(b, u.href); });
on('vclose', (b, id, e) => { return closeVisual(); });
on('vblock', (b, id, e) => { if (b.dataset.move) closeVisual(); return fileBlock(id); });
on('vedit', (b, id, e) => { return post('/api/edit', { file: b.dataset.file }).then(() => { $('#vft').textContent = `Opened in ${S.editor.split(/\s/)[0]}`; }, (e) => { $('#vft').textContent = e.message; }); });
