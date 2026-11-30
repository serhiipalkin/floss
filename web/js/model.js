import { A } from './agents.js';
import { closeDlg, openDlg, post } from './dialogs.js';
import { render } from './render.js';
import { on } from './router.js';
import { S, UI } from './state.js';
import { $, esc, raw } from './util.js';

/* ---------- /model: the models the CLI lists for this login, as in Claude Code's picker ---------- */
// Aliases (default, opus, fable, sonnet, haiku) come first; full ids of older versions sit behind "More models".
const all = () => (S.modelList.length ? S.modelList : S.models.map((value) => ({ value, name: value, description: '', efforts: [] })));
const rows = (d) => { const l = all(), main = l.filter((m) => !m.value.startsWith('claude-')), rest = l.filter((m) => m.value.startsWith('claude-'));
  return d.more ? [...main, ...rest] : main.concat(rest.length ? [null] : []); };
const current = (d) => (d.id === 'new' ? UI.newChat && UI.newChat.model : (A(d.id) || {}).model);
const effortOf = (d, m) => (m && m.efforts.length ? (m.efforts.includes(d.effort) ? d.effort : m.efforts.includes('medium') ? 'medium' : m.efforts[0]) : null);

export function openModel(id) {
  const a = id === 'new' ? null : A(id);
  if (id !== 'new' && !a) return;
  const d = { kind: 'model', id, more: false, effort: a && a.effort, sel: 0 };
  d.sel = Math.max(0, rows(d).findIndex((m) => m && m.value === current(d)));
  if (document.activeElement) document.activeElement.blur(); // arrows and Enter belong to the picker, not the message box
  openDlg(d);
}
export function modelHTML(d) {
  const l = rows(d), cur = current(d), sel = l[d.sel], eff = effortOf(d, sel);
  return `<h2>Select model</h2><p>Switch the model of ${d.id === 'new' ? 'the new chat' : esc(d.id)}.</p>
    <div class="mdl" role="listbox" aria-label="Models">${l.map((m, n) => `<div class="mdr${n === d.sel ? ' on' : ''}" role="option" aria-selected="${n === d.sel}" data-act="mpick" data-n="${n}"><span class="mdp" aria-hidden="true">${n === d.sel ? '❯' : ''}</span><span class="mdn">${m ? esc(m.name) : 'More models'}${m && m.value === cur ? ' ✔' : ''}</span><span class="mdd faint">${m ? esc(m.description) : ''}</span></div>`).join('')}</div>
    ${eff ? `<p class="mde"><button class="ghost" data-act="meff" data-n="-1" aria-label="Lower effort" title="Lower effort">‹</button> ${esc(eff[0].toUpperCase() + eff.slice(1))} effort <button class="ghost" data-act="meff" data-n="1" aria-label="Higher effort" title="Higher effort">›</button></p>` : ''}
    ${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<p class="faint" style="font-size:11px">↑/↓ to choose · ←/→ to adjust effort · Enter to switch · Esc to cancel</p>
    <div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">Switch model</button></div>`;
}
const redraw = (d) => { $('#dlg .dlg').innerHTML = modelHTML(d); };
// Enter on a model switches the chat; on "More models" it opens the older versions.
export async function modelOk(d) {
  const m = rows(d)[d.sel];
  if (!m) { d.more = true; return redraw(d); }
  const effort = effortOf(d, m) && d.effort;
  if (d.id === 'new') { UI.newChat.model = m.value; closeDlg(); return render(true); }
  await post(`/api/agents/${d.id}/model`, { model: m.value, effort });
  raw.set('floss.model', m.value);
  closeDlg();
}
const step = (d, n) => { const m = rows(d)[d.sel], e = effortOf(d, m); if (!e) return; d.effort = m.efforts[Math.min(m.efforts.length - 1, Math.max(0, m.efforts.indexOf(e) + n))]; redraw(d); };
const move = (d, n) => { const k = rows(d).length; d.sel = (d.sel + n + k) % k; redraw(d); };
document.addEventListener('keydown', (e) => {
  const d = UI.dlg;
  if (!d || d.kind !== 'model' || e.isComposing || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) return;
  if (e.target.closest && e.target.closest('button') && e.key === 'Enter') return; // a focused button keeps its own Enter
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.key === 'Enter') return modelOk(d).catch((er) => { d.err = er.message; redraw(d); });
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') return move(d, e.key === 'ArrowDown' ? 1 : -1);
  step(d, e.key === 'ArrowRight' ? 1 : -1);
}, true);
on('mpick', (b) => { const d = UI.dlg; d.sel = +b.dataset.n; return rows(d)[d.sel] ? redraw(d) : modelOk(d); });
on('meff', (b) => step(UI.dlg, +b.dataset.n));
