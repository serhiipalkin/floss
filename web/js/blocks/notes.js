// Notes: this workflow's Markdown notes, newest first. + makes an empty one and opens it in the editor; a row opens its preview
// in the floating panel (its Edit button works there too) or opens it in the editor.
import { ago } from './docs.js';
import { favBtn } from './favs.js';
import { closeVisual } from './floating.js';
import { post } from '../dialogs.js';
import { setLayout } from '../layout.js';
import { on } from '../router.js';
import { S, UI } from '../state.js';
import { $, I, esc, store } from '../util.js';

// Pinned notes go first (page-only, floss.npins: note id -> true), newest first in each part.
export const myNotes = () => S.notes.filter((n) => n.wf === UI.wf).sort((a, b) => !!UI.npins[b.id] - !!UI.npins[a.id]);
const edName = () => (S.editor || 'the editor').split(/\s/)[0];
export const notesAddHTML = () => `<button class="ghost tplb" data-act="noteadd" title="Write a new note in ${esc(edName())}" aria-label="New note">${I('plus')}<span class="bl">New note</span></button>`;
export function notesHTML() {
  const l = myNotes(), err = UI.noteErr ? `<div class="err">${esc(UI.noteErr)}</div>` : '';
  if (!l.length) return `${err}<div class="empty">Notes you write for this workflow land here. <button data-act="noteadd" style="display:inline-flex;align-items:center;gap:4px">${I('plus')}New note</button></div>`;
  return `${err}<div class="slist">${l.map((n) => `<div class="vrow"><div class="row">${UI.noteDel === n.id
    ? `<span class="ell" style="flex:1">Delete <b>${esc(n.title)}</b>?</span><button data-act="notedelno">Keep it</button><button class="danger" data-act="notedelok" data-id="${n.id}">Delete</button>`
    : `<b class="ell" style="flex:1">${esc(n.title)}</b><button data-act="vopen" data-id="${n.id}" title="Preview it in the floating panel">Open</button><button data-act="noteedit" data-id="${n.id}" title="Open it in ${esc(edName())} to edit it">${I('pen')}<span class="bl">Edit</span></button>${favBtn(n.id, 'note', n.title)}<button class="pin" data-act="notepin" data-id="${n.id}" aria-pressed="${!!UI.npins[n.id]}" aria-label="${UI.npins[n.id] ? 'Unpin' : 'Pin'}" title="${UI.npins[n.id] ? 'Unpin: back among the others by time' : 'Pin: keep it at the top'}">${I('pin')}<span class="bl">${UI.npins[n.id] ? 'Pinned' : 'Pin'}</span></button><button class="ghost" data-act="notedel" data-id="${n.id}" title="Delete this note (moved to the store's trash)" aria-label="Delete this note">×</button>`}</div>
    <div class="row faint" style="font-size:11px"><span class="mono ell" style="flex:1" title="${esc(n.file)}">${esc(n.file.split('/').pop())}</span><span title="${esc(new Date(n.t).toLocaleString())}">${ago(n.t)}</span></div></div>`).join('')}</div>`;
}
const paint = () => { $('#b-notes').innerHTML = notesHTML(); };
// Opening the editor (it may not be installed) or deleting can fail: say so in the block until the next try.
const edit = (p) => p.then(() => { UI.noteErr = ''; }, (e) => { UI.noteErr = e.message; }).finally(paint);

on('noteadd', (b, id, e) => { return edit(post('/api/notes', { wf: UI.wf })); });
on('notepin', (b, id, e) => { if (UI.npins[id]) delete UI.npins[id]; else UI.npins[id] = true; store.set('floss.npins', UI.npins); return paint(); });
on('notedel', (b, id, e) => { UI.noteDel = id; return paint(); });
on('notedelno', (b, id, e) => { UI.noteDel = null; return paint(); });
// Its preview goes too: the floating panel closes if it shows the note, and a block of it leaves the layout.
on('notedelok', (b, id, e) => {
  UI.noteDel = null;
  if ($(`#vf iframe[src$="/notes/${id}"]`)) closeVisual();
  if (UI.lay.some((p) => p.id === `f:${id}`)) setLayout(UI.lay.filter((p) => p.id !== `f:${id}`));
  return edit(post(`/api/notes/${id}`, {}, 'DELETE'));
});
on('noteedit', (b, id, e) => { const n = S.notes.find((x) => x.id === id); return n && edit(post('/api/edit', { file: n.file })); });
// Previews follow the file: when a note is saved, the floating panel and any block showing it load it again.
export function notesSeen(prev) {
  for (const n of S.notes) {
    const o = prev.find((x) => x.id === n.id);
    if (o && o.t !== n.t) document.querySelectorAll(`#vf iframe[src$="/notes/${n.id}"], [data-blk="f:${n.id}"] iframe`).forEach((f) => { f.src = f.src; });
  }
}
