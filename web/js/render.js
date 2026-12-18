import { chgHTML, chgN, chgSortHTML } from './blocks/changes.js';
import { chatBlocksPaint, chatsHTML } from './blocks/chats.js';
import { FILES, filesArchN, filesHTML, sortHTML, wfFiles } from './blocks/docs.js';
import { favList, favsHTML } from './blocks/favs.js';
import { mrList, mrsHTML } from './blocks/mrs.js';
import { myNotes, notesAddHTML, notesHTML } from './blocks/notes.js';
import { filesPaint } from './blocks/files.js';
import { archToggleHTML, flowHTML, flowSortHTML, isArch } from './blocks/flow.js';
import { notifyPaint } from './notifications.js';
import { repoRows, reposHTML, wdirsHTML, wfDirs } from './blocks/repos.js';
import { TK, tasksHTML, tasksLoad } from './blocks/tasks.js';
import { S, UI, curWf, drag, inWf, live } from './state.js';
import { $, I } from './util.js';
import { wfsHTML } from './workflows.js';

/* ---------- render ---------- */
export let raf = 0;
export function render(now) {
  cancelAnimationFrame(raf);
  if (now) return paint();
  raf = requestAnimationFrame(paint);
}
// Each conversation's scroll position: 'end' (follows new messages) or a pixel offset. A hidden one (its block
// collapsed) can't be measured, so it keeps the position it had and gets it back when the block opens.
export const convScroll = {};
export function saveScroll() { document.querySelectorAll('[data-conv]').forEach((c) => { if (c.clientHeight) convScroll[c.dataset.conv] = c.scrollHeight - c.scrollTop - c.clientHeight < 30 ? 'end' : c.scrollTop; }); }
export function restoreScroll() { document.querySelectorAll('[data-conv]').forEach((c) => { const s = convScroll[c.dataset.conv]; c.scrollTop = s === undefined || s === 'end' ? c.scrollHeight : s; }); }
export function toEnd(id) { const c = document.querySelector(`[data-conv="${CSS.escape(id)}"]`); if (c) c.scrollTop = c.scrollHeight; convScroll[id] = 'end'; }
export function paint() {
  if (drag.chat) return void (drag.paintLater = true); // re-rendering would drop the chat being dragged
  // Keep focus, caret and each conversation's scroll position across the full re-render. Focus comes back with preventScroll:
  // a plain focus() scrolls the page to the chat on every update, even when you've scrolled away to read something else.
  const ae = document.activeElement, draft = ae && ae.dataset && ae.dataset.draft, grip = ae && ae.matches && ae.matches('.chgrip');
  const other = !draft && ae && ae.dataset && ae.dataset.other && ae.id, sel = (draft || other) && [ae.selectionStart, ae.selectionEnd], top = ae && ae.scrollTop; // a question's own-answer box; top keeps a long draft scrolled to the caret
  saveScroll();
  $('#chats').innerHTML = chatsHTML();
  chatBlocksPaint();
  try { // a block that fails to render must not leave the chats scrolled to the top and the message box unfocused
    $('#cols').innerHTML = segHTML('cols', 'Chat columns', [[0, 'Auto', 'One column per open chat'], [1, '1', '1 column'], [2, '2', '2 columns'], [3, '3', '3 columns']]);
    $('#flow').innerHTML = flowHTML(); $('#fsort').innerHTML = flowSortHTML(); $('#farch').innerHTML = archToggleHTML(Object.values(S.agents).filter((a) => inWf(a) && isArch(a)).length, UI.showArch, 'showarch');
    for (const [k, [, show, act, , , sort]] of Object.entries(FILES)) { $(`#b-${k}`).innerHTML = filesHTML(k); $(`#sort-${k}`).innerHTML = (k === 'vis' ? `<button class="ghost tplb" data-act="tpls" aria-label="Templates" title="Rename, move or delete visual templates">${I('tpl')}<span class="bl">Templates</span></button>` : '') + (k === 'docs' ? `<button class="ghost farch" data-act="nospd" aria-pressed="${UI.noSpD}" title="Hide files that belong to AI tools: superpowers, .claude and similar agent folders, CLAUDE.md, AGENTS.md">Hide AI files</button>` : '') + sortHTML(sort); $(`#cnt-${k}`).textContent = wfFiles(k).length || ''; $(`#arch-${k}`).innerHTML = archToggleHTML(filesArchN(k), UI[show], act); }
    $('#b-wdirs').innerHTML = wdirsHTML(); $('#sort-wdirs').innerHTML = `<button class="ghost" data-act="wfrename" title="Add or remove this workflow's folders">Edit folders</button>`; $('#cnt-wdirs').textContent = wfDirs().length;
    filesPaint();
    $('#b-notes').innerHTML = notesHTML(); $('#sort-notes').innerHTML = notesAddHTML(); $('#cnt-notes').textContent = myNotes().length || '';
    $('#b-favs').innerHTML = favsHTML(); $('#cnt-favs').textContent = favList().length || '';
    if (live && UI.wf && TK.key !== `${UI.wf}\n${wfDirs().join('\n')}`) tasksLoad();
    if (!drag.task) $('#b-tasks').innerHTML = tasksHTML(); // not while a task is dragged: re-rendering would drop it
    $('#sort-tasks').innerHTML = `<span class="row" style="gap:4px"><button class="ghost" data-act="tedmode" aria-pressed="${TK.edit}" title="${TK.edit ? 'Back to running tasks' : 'Add, change, delete and reorder tasks'}">${TK.edit ? 'Done' : 'Edit'}</button><button class="ghost" data-act="treload" title="Read the tasks.json files again" aria-label="Reload the tasks">↻</button></span>`; $('#cnt-tasks').textContent = TK.roots.reduce((t, g) => t + g.tasks.length, 0) || '';
    $('#b-repos').innerHTML = reposHTML(); $('#sort-repos').innerHTML = sortHTML('rSort', 'repos', 'Newest first by when an agent last worked there'); $('#cnt-repos').textContent = new Set(repoRows().map((r) => r.id)).size || '';
    $('#b-chg').innerHTML = chgHTML(); $('#sort-chg').innerHTML = chgSortHTML(); $('#cnt-chg').textContent = chgN() || '';
    $('#b-mrs').innerHTML = mrsHTML(); $('#cnt-mrs').textContent = mrList().length || '';
  } finally {
    restoreScroll();
    if (draft) { const t = document.querySelector(`[data-draft="${CSS.escape(draft)}"]`); if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(...sel); t.scrollTop = top; } }
    if (other) { const t = document.getElementById(other); if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(...sel); t.scrollTop = top; } }
    if (grip) { const g = $('#chats .chgrip'); if (g) g.focus({ preventScroll: true }); }
  }
  const so = $('#chats .slr.on'), sm = so && so.parentElement; // scroll only the command list, never the page
  if (sm) sm.scrollTop = Math.min(so.offsetTop, Math.max(sm.scrollTop, so.offsetTop + so.offsetHeight - sm.clientHeight));
  if (!drag.tab) $('#wfs').innerHTML = wfsHTML(); // re-rendering would drop the tab being dragged
  const w = curWf();
  document.documentElement.style.setProperty('--wf-h', w && Number.isFinite(w.hue) ? w.hue : 195);
  $('#sum').innerHTML = live ? limitsHTML() : 'Disconnected from the server, reconnecting…';
  notifyPaint(); // the view may have changed: workflow, phase, layout, archive
}
// Plan usage as the CLI last reported it (rate_limit_event): the 5-hour session and the week, each with when it resets.
function limitsHTML() {
  const L = S.limits || {}, now = Date.now() / 1000;
  const one = (k, label) => {
    const w = L[k];
    if (!w) return '';
    const over = w.resetsAt <= now, used = over ? 0 : Math.round(w.used * 100);
    const at = new Date(w.resetsAt * 1000), today = at.toDateString() === new Date().toDateString();
    const when = over ? '' : ` · resets ${today ? '' : at.toLocaleDateString([], { weekday: 'short' }) + ' '}${at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    const lvl = used >= 95 ? 'bad' : used >= 80 ? 'warn' : '';
    return `<span class="lim ${lvl}" title="${label}: ${used}% used${when}"><span class="lim-l">${label}</span><span class="lim-m"><i style="width:${used}%"></i></span>${used}%<span class="lim-l">${when}</span></span>`;
  };
  return one('five_hour', 'Session') + one('seven_day', 'Week') || 'Plan usage shows after an agent replies';
}

export function segHTML(k, label, opts) {
  return `<span class="row segw"><span class="muted" style="font-size:12px">${label}</span><span class="seg" role="group" aria-label="${label}">${opts.map(([n, t, tip]) => `<button data-act="seg" data-k="${k}" data-n="${n}" aria-pressed="${UI[k] === n}" title="${tip}">${t}</button>`).join('')}</span></span>`;
}
