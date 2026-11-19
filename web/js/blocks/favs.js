// Favourites: chats from Discussion flow, files and folders from Files, docs and visuals, starred per workflow, newest first (page-only, like pins:
// floss.favs: workflow id -> [{ id, t, name }]). Files and folders are "fx:" + their Files key, chats their agent id; t is chat, file, dir, doc or vis.
import { A, nameOf } from '../agents.js';
import { openChat } from './chats.js';
import { filesPaint, fxBlk, fxIcon, fxKeyOf, fxOpen, fxSave, fxs } from './files.js';
import { openVisual } from './floating.js';
import { blkShow } from './graph.js';
import { base } from './repos.js';
import { render } from '../render.js';
import { on } from '../router.js';
import { S, UI } from '../state.js';
import { I, esc, store } from '../util.js';

export const favList = () => UI.favs[UI.wf] || [];
export const isFav = (id) => favList().some((f) => f.id === id);
export function favToggle(id, t, name) {
  const l = favList().filter((f) => f.id !== id);
  if (l.length === favList().length) l.unshift({ id, t, name });
  UI.favs[UI.wf] = l; store.set('floss.favs', UI.favs);
  filesPaint(true); render(true);
}
export const favTip = (on) => on ? 'Remove from Favourites' : 'Add to Favourites';
// lbl: with a label (hidden when narrow), as in a flow box's footer.
export const favBtn = (id, t, name, lbl) => `<button class="${lbl ? '' : 'ghost '}favb" data-act="fav" data-id="${esc(id)}" data-t="${t}" data-name="${esc(name)}" aria-pressed="${isFav(id)}" aria-label="${favTip(isFav(id))}" title="${favTip(isFav(id))}">${I('star')}${lbl ? `<span class="bl">${isFav(id) ? 'In favourites' : 'Add to favourites'}</span>` : ''}</button>`;
// On a Files row (itself a button, so a span); roots aren't starred.
export const fxStar = (k, name, dir) => k.endsWith('\n') ? '' : `<span class="fxfav${isFav(`fx:${k}`) ? ' on' : ''}" data-act="fav" data-id="${esc(`fx:${k}`)}" data-t="${dir ? 'dir' : 'file'}" data-name="${esc(name)}" title="${favTip(isFav(`fx:${k}`))}">${I('star')}</span>`;
export const FAV_G = [['Chats', ['chat']], ['Files and folders', ['file', 'dir']], ['Docs', ['doc']], ['Notes', ['note']], ['Visuals', ['vis']]];
export function favsHTML() {
  const l = favList();
  if (!l.length) return `<div class="empty">Star a chat in Discussion flow, a file or folder in Files, or a doc, note or visual, to keep it here.</div>`;
  const row = (f) => {
    if (f.t === 'chat') {
      const a = A(f.id), b = a && a.kind === 'builtin';
      return `<div class="favr${a ? '' : ' gone'}"><button class="favo" data-act="favgo" data-id="${esc(f.id)}" data-t="chat" title="${a ? 'Open its chat' : 'This agent is gone'}"${a ? '' : ' disabled'}><span class="fxi">${I(!a || !a.parent ? 'terminal' : b ? 'bot' : 'branch')}</span><span class="ell">${esc(a ? a.title : f.name)}</span></button><span class="fpath faint ell">${a ? esc(nameOf(a)) : 'No longer there'}</span>${favBtn(f.id, f.t, f.name)}</div>`;
    }
    const fx = f.t === 'file' || f.t === 'dir', [root, path] = fx ? f.id.slice(3).split('\n') : [], v = !fx && (f.t === 'doc' ? S.docs : f.t === 'note' ? S.notes : S.visuals).find((x) => x.id === f.id);
    const name = v ? v.title : f.name, gone = !fx && !v;
    const ic = fx ? fxIcon(f.name, f.t === 'dir', false) : `<span class="fxi">${I(f.t === 'doc' ? 'doc' : f.t === 'note' ? 'pen' : 'eye')}</span>`;
    const sub = fx ? `${base(root)}/${path}` : gone ? 'No longer there' : v.path || v.file.split('/').pop();
    const tip = gone ? 'Its file is gone' : f.t === 'dir' ? 'Show it in Files' : 'Open it in the floating panel';
    return `<div class="favr${gone ? ' gone' : ''}"${gone ? '' : ` draggable="true" data-ref="${esc(fx ? `${root}/${path}` : v.file)}"`}><button class="favo" data-act="favgo" data-id="${esc(f.id)}" data-t="${f.t}" title="${tip}"${gone ? ' disabled' : ''}>${ic}<span class="ell">${esc(name)}</span></button><span class="fpath mono faint ell" title="${esc(fx ? `${root}/${path}` : sub)}">${esc(sub)}</span>${favBtn(f.id, f.t, f.name)}</div>`;
  };
  return FAV_G.map(([h, ts]) => { const g = l.filter((f) => ts.includes(f.t)); return g.length ? `<div class="sgrp"><div class="lbl">${h}</div>${g.map(row).join('')}</div>` : ''; }).join('');
}
// A starred folder, or a file on show: open the folders above it (and a folder itself) in Files (the block used last), select it and scroll to it.
export function fxReveal(k, file) {
  const b = fxBlk(), F = fxs(b), [root, path] = k.split('\n'), ps = path.split('/');
  for (let i = 1; i <= ps.length - !!file; i++) F.open[`${root}\n${ps.slice(0, i).join('/')}`] = true;
  delete F.open[`${root}\n`]; fxSave(b);
  F.sel = k; F.reveal = k; blkShow(b, 'wdirs'); filesPaint(true, b);
}
// A click selects; a click on the selected file opens it in the floating panel, as visuals and docs open. b: the Files block.
export function fxClick(b, k, dir) {
  const F = fxs(b);
  if (!dir && F.sel === k) return openVisual(`fx:${k}`);
  F.sel = k;
  if (dir) { F.open[k] = !fxOpen(F, k); if (F.open[k] === k.endsWith('\n')) delete F.open[k]; fxSave(b); }
  filesPaint(true, b);
}

on('fxsel', (b, id, e) => { const k = fxKeyOf(b.dataset.file); return k && fxReveal(k, true); });
on('fav', (b, id, e) => { return favToggle(id, b.dataset.t, b.dataset.name); });
on('favgo', (b, id, e) => { return b.dataset.t === 'chat' ? openChat(id) : b.dataset.t === 'dir' ? fxReveal(id.slice(3)) : openVisual(id); });
