import { A, running } from './agents.js';
import { openChat, setChatH } from './blocks/chats.js';
import { atList, atTrack, cycleMode, histStep, pickAt, pickSlash, queuedOf, slashList, unqueue } from './blocks/composer.js';
import { closeVisual, pickVersion } from './blocks/floating.js';
import { graphRepo } from './blocks/graph.js';
import { attach, closeDlg, dlgOk, post, send } from './dialogs.js';
import { colPx, colWidths, moveSplit, setLayout, wKey } from './layout.js';
import { render } from './render.js';
import { UI } from './state.js';
import { $ } from './util.js';

document.addEventListener('input', (e) => { if (e.target.id === 'fq') { UI.q = e.target.value; return render(); } const id = e.target.dataset.draft; if (!id) return;
  const was = UI.drafts[id] || ''; UI.drafts[id] = e.target.value;
  if (UI.hist[id]) { delete UI.hist[id]; render(); }
  if (was.startsWith('/') || e.target.value.startsWith('/')) { UI.slash = { id, sel: 0, off: null }; render(); }
  if (atTrack(e.target)) render(); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && UI.dlg) return closeDlg();
  if (e.key === 'Escape' && e.target.id === 'fq') { e.target.value = UI.q = ''; return render(); }
  // The "@" and slash command menus take the arrows, Tab, Enter and Esc while one is open.
  const did = e.target.dataset.draft, at = did && !e.isComposing && atList(did), sl = did && !e.isComposing && !(at && at.length) && slashList(did);
  const menu = at && at.length ? [at, 'at', pickAt, () => { UI.at = {}; }] : sl && sl.length ? [sl, 'slash', pickSlash, () => { UI.slash.off = did; }] : null;
  if (menu) {
    const [l, k, pick, close] = menu, cur = UI[k].id === did ? Math.min(UI[k].sel, l.length - 1) : 0;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); Object.assign(UI[k], { id: did, sel: (cur + (e.key === 'ArrowDown' ? 1 : l.length - 1)) % l.length }); return render(true); }
    if (e.key === 'Tab' || (e.key === 'Enter' && !e.shiftKey)) { e.preventDefault(); return pick(did, cur, e.key === 'Enter'); }
    if (e.key === 'Escape') { close(); return render(true); }
  }
  const tx = e.target;
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && tx.dataset.draft && tx.dataset.draft !== 'new' && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey && !e.isComposing && tx.selectionStart === tx.selectionEnd
    && (e.key === 'ArrowUp' ? !tx.value.slice(0, tx.selectionStart).includes('\n') : !tx.value.slice(tx.selectionEnd).includes('\n'))) {
    // Up with your messages queued edits them, as in Claude Code; otherwise Up and Down walk your earlier messages.
    if (e.key === 'ArrowUp' && !UI.hist[tx.dataset.draft] && queuedOf(tx.dataset.draft).length) { e.preventDefault(); return unqueue(tx.dataset.draft); }
    if (histStep(tx, e.key === 'ArrowUp')) return e.preventDefault();
  }
  // As in Claude Code: Shift+Tab switches the agent's permission mode.
  if (e.key === 'Tab' && e.shiftKey && !e.isComposing && tx.dataset.draft && tx.dataset.draft !== 'new') { e.preventDefault(); return cycleMode(tx.dataset.draft); }
  // As in the terminal: Enter sends a chat message, Shift+Enter starts a new line.
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.dataset.draft) { e.preventDefault(); return send(e.target.dataset.draft); }
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && UI.dlg) return dlgOk();
  // Esc in a busy agent's composer stops its turn; the agent keeps its session.
  if (e.key === 'Escape' && !UI.dlg && e.target.dataset.draft && e.target.dataset.draft !== 'new') { const a = A(e.target.dataset.draft); if (a && running(a) && a.status === 'working') return post(`/api/agents/${a.id}/interrupt`, {}).catch((er) => alert(er.message)); }
  if (e.key === 'Escape' && !UI.dlg && !$('#vf').hidden && !e.target.dataset.draft && e.target.id !== 'fq') return closeVisual();
  if (e.key === 'Enter' && UI.dlg && (UI.dlg.kind === 'rename' || UI.dlg.kind === 'tpl' || UI.dlg.kind === 'fxopen') && e.target.tagName === 'INPUT') { e.preventDefault(); return dlgOk(); }
  if (e.key === 'Enter' && e.target.dataset.dirin !== undefined) { e.preventDefault(); return $('#dlg [data-act="diradd"]').click(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.fbox')) { e.preventDefault(); openChat(e.target.dataset.id); }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.matches('.csplit')) { e.preventDefault(); const r = +e.target.dataset.r; moveSplit(r, +e.target.dataset.i, e.key === 'ArrowRight' ? 40 : -40, colPx(r), +e.target.dataset.j); colWidths(r, UI.lw[wKey(r)], true); }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.target.matches('.chgrip')) { e.preventDefault(); setChatH(UI.chatH + (e.key === 'ArrowDown' ? 40 : -40), true); }
});
document.addEventListener('mousedown', (e) => { if (e.target.closest && e.target.closest('.slr')) e.preventDefault(); }); // the message box keeps focus
document.addEventListener('change', (e) => { if (e.target.dataset.grepo) return graphRepo(e.target.dataset.grepo, e.target.value); if (e.target.dataset.vver !== undefined) return pickVersion(e.target.value); if (e.target.dataset.newmodel !== undefined) UI.newChat.model = e.target.value; if (e.target.id === 'lcn' && e.target.value !== '') { const n = Math.min(6, Math.max(1, Math.round(+e.target.value) || 1)); setLayout(UI.lay, [n]); } });
// Images pasted into a message box or dropped anywhere on its chat are attached to that message.
document.addEventListener('paste', (e) => {
  const id = e.target.dataset && e.target.dataset.draft, files = e.clipboardData && e.clipboardData.files;
  if (!id || !files || ![...files].some((f) => f.type.startsWith('image/'))) return;
  e.preventDefault(); attach(id, files);
});
