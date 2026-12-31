import { A, famOf, fst, kidsOf, nameOf, nb, running, shown, usageText } from '../agents.js';
import { atHTML, attachBtn, histHTML, modeBtn, slashHTML, thumbsHTML, tplBtn, tplComposerHTML } from './composer.js';
import { ASK, convHTML } from './conversation.js';
import { boxActs } from './flow.js';
import { openVisual } from './floating.js';
import { blkShow } from './graph.js';
import { openDlg, openNew, post } from '../dialogs.js';
import { render } from '../render.js';
import { on } from '../router.js';
import { addBlock, pickPlace, setLayout } from '../layout.js';
import { phasesPaint } from '../phases.js';
import { collPaint } from '../side.js';
import { S, UI, curChats, curPhase, inBlock, inWf, setChats, setWf } from '../state.js';
import { $, I, esc, fmtTok, since, store } from '../util.js';
import { switchWf } from '../workflows.js';

// A chat column in Chats, or (blk) the header and body of a chat moved to a block of its own (see chatBlocksPaint).
export function colHTML(id) {
  const a = A(id), f = famOf(a);
  return `<section class="panel chcol${f ? ` fam fam${f}` : ''}" data-col="${a.id}" aria-label="Chat: ${esc(a.title)}">${colHead(a)}${colBody(a)}</section>`;
}
function colHead(a, blk) {
  const b = a.kind === 'builtin', f = famOf(a), kids = kidsOf(a.id).map((k) => nb(k.id, 'c')).join('');
  const label = `${esc(b ? nameOf(a) + ' · read-only' : a.id + ' · ' + a.model)}${a.status === 'stopped' ? ' · Stopped' : ''}`, open = !!UI.use[a.id];
  const name = a.usage ? `<button class="ghost cname ell" data-act="use" data-id="${a.id}" aria-expanded="${open}" title="${open ? 'Hide' : 'Show'} usage">${label}</button>` : `<span class="muted ell cname">${label}</span>`;
  const grip = blk ? `<span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}` : `<span class="bgrip" draggable="true" data-cgrip="${a.id}" title="Drag to move this chat" aria-hidden="true">⠿</span>`;
  const move = blk ? `<button class="ghost" data-act="chback" data-id="${a.id}" aria-label="Back to Chats" title="Put this chat back in the Chats block">${I('up')}<span class="bl">Back to Chats</span></button><button class="ghost" data-act="bclose" data-id="c:${a.id}" aria-label="Close this chat" title="Close this chat">×</button>`
    : `<button class="ghost" data-act="chblk" data-id="${a.id}" aria-label="Move to a block" title="Move this chat out of Chats into a block of its own, to place it anywhere in the layout">${I('square')}<span class="bl">Move to a block</span></button><button class="ghost" data-act="close" data-id="${a.id}" aria-label="Close this chat" title="Close this chat">×</button>`;
  return `<header>${grip}${nb(a.id)}${f ? '<span class="fdot" aria-hidden="true"></span>' : ''}${I(b ? 'bot' : a.kind === 'fork' ? 'branch' : 'terminal')}<h2 class="ell" style="min-width:0"><button class="ctitle" data-act="rename" data-id="${a.id}" title="${esc(a.title)}
Click to rename">${a.kind !== 'top' ? '↳ ' : ''}${esc(a.title)}</button></h2>${kids}${fst(a)}${name}${boxActs(a, 'ghost')}${move}</header>`;
}
function colBody(a) {
  const hint = !running(a) ? 'Not running: Enter resumes its saved session' : a.status === 'working' && !a.waitBg ? 'Busy: your message waits for the end of its turn · Esc stops the turn' : 'Enter to send · Shift+Enter for a new line';
  const foot = a.kind === 'builtin' ? '' : `<div class="fcomp" data-comp="${a.id}">${tplComposerHTML(a.id)}${thumbsHTML(a.id)}${histHTML(a.id)}<div class="fpr"><span class="pr" aria-hidden="true">❯</span><textarea rows="1" data-draft="${a.id}" aria-label="Message ${esc(a.id)}" placeholder="Message ${esc(a.id)}…">${esc(UI.drafts[a.id] || '')}</textarea></div>${slashHTML(a.id)}${atHTML(a.id)}<div class="row">${attachBtn(a.id)}${tplBtn(a.id)}<span class="faint" style="font-size:11px">${hint}</span></div><div class="row">${modeBtn(a)}</div></div>`;
  return `${a.usage && UI.use[a.id] ? `<div class="cuse" title="${esc(a.cmd || '')}">${esc(a.id)}${a.sessionId ? ` · session ${esc(a.sessionId)}` : ''} · ${esc(usageText(a))}</div>` : ''}
    <div class="fconv" data-conv="${a.id}">${convHTML(a)}</div>${foot}${subsHTML(a)}`;
}
// A chat moved out of Chats is a layout block of its own (id "c:" + the agent's id), saved with the view's layout. Its section stays
// (moved by layoutPaint, its height kept by keepHeights); each paint redraws its header and body. One not on this view is emptied,
// so the same chat never has two message boxes on the page.
export function chatSection(k) {
  $('#live').insertAdjacentHTML('beforeend', `<section class="panel chcol cblk" data-blk="${esc(k)}" data-col="${esc(k.slice(2))}" aria-label="Chat">${colHead(A(k.slice(2)), true)}<div class="pb"></div></section>`);
}
// Saved chat blocks of this view get their sections back; ones whose agent is gone, or moved to another workflow, leave its layout.
// Before the snapshot nothing is known yet.
export function chatSections() {
  if (!S.workflows.length) return;
  const lay = UI.lay.filter((p) => !p.id.startsWith('c:') || inWf(A(p.id.slice(2))));
  for (const p of lay) if (p.id.startsWith('c:') && !$(`#live [data-blk="${CSS.escape(p.id)}"]`)) chatSection(p.id);
  if (lay.length !== UI.lay.length) setLayout(lay);
}
export function chatBlocksPaint() {
  for (const s of document.querySelectorAll('#live .cblk')) {
    const a = A(s.dataset.col), pb = s.querySelector(':scope > .pb');
    if (!a || !inBlock(a.id)) { pb.replaceChildren(); continue; }
    const f = famOf(a);
    s.className = `panel chcol cblk${f ? ` fam fam${f}` : ''}${UI.coll[s.dataset.blk] ? ' coll' : ''}`; s.setAttribute('aria-label', `Chat: ${a.title}`);
    s.querySelector(':scope > header').outerHTML = colHead(a, true);
    pb.innerHTML = colBody(a);
  }
  collPaint();
}
// Its running sub-agents and background shells under the composer, as Claude Code's footer lists them: "● main" (this agent), then per
// sub-agent "○ type  task" with the time since start and tokens so far on the right (a click opens its chat), then per background
// shell "○ shell  description" with its time (a click shows its output in the floating panel). Background sub-agents are in the first list already, as agents of their own.
export function subsHTML(a) {
  const l = kidsOf(a.id).filter((k) => k.status === 'working'), sh = (a.bg || []).filter((t) => t.type !== 'local_agent');
  if (!l.length && !sh.length) return '';
  const n = l.length + sh.length;
  return `<div class="fsubs" role="group" aria-label="${n} running in the background or as sub-agents"><div class="fmain">● main</div>${l.map((k) => `<button class="fsub" data-act="open" data-id="${esc(k.id)}" title="${esc(k.activity || k.title)} · open ${esc(nameOf(k))}'s chat"><span aria-hidden="true">○</span><span class="ft">${esc(k.kind === 'fork' ? 'fork' : k.subtype || 'sub-agent')}</span><span class="fd ell">${esc(k.title)}</span><span class="fr"><span data-since="${k.created}">${since(k.created)}</span>${k.usage && k.usage.total_tokens ? ` · ↓ ${fmtTok(k.usage.total_tokens)} tokens` : ''}</span></button>`).join('')}${sh.map((t) => `<button class="fsub" data-act="bgtask" data-id="${esc(a.id)}" data-tid="${esc(t.id)}" title="${esc(t.desc)} · running in the background · show its output"><span aria-hidden="true">○</span><span class="ft">${t.type === 'local_bash' ? 'shell' : esc(String(t.type).replace(/^local_/, ''))}</span><span class="fd ell">${esc(t.desc)}</span><span class="fr"><span data-since="${t.at}">${since(t.at)}</span></span></button>`).join('')}</div>`;
}
// "New agent" opens this empty chat first; its first message is the task that starts the agent. It lives only in the page.
export function newColHTML() {
  return `<section class="panel chcol" data-col="new" aria-label="Chat: new agent"><header>${I('terminal')}<h2 class="ell" style="min-width:0">New agent</h2><span class="muted ell" style="font-size:12px">Not started</span><span style="flex:1"></span><button class="ghost" data-act="close" data-id="new" aria-label="Close this chat without starting an agent" title="Close this chat without starting an agent">×</button></header>
    <div class="fconv" data-conv="new"><div class="fsys">Your first message is the task. Sending it starts its own <span class="mono">claude</span> process and session in this repo, with its own lane; it can message other agents by name.</div></div>
    <div class="fcomp" data-comp="new">${tplComposerHTML('new')}${thumbsHTML('new')}<div class="fpr"><span class="pr" aria-hidden="true">❯</span><textarea rows="1" data-draft="new" aria-label="Task for the new agent" placeholder="What should this agent do?">${esc(UI.drafts.new || '')}</textarea></div>${slashHTML('new')}${atHTML('new')}<div class="row">${attachBtn('new')}${tplBtn('new')}<label class="row faint" style="font-size:11px">Model<select data-newmodel aria-label="Model for the new agent">${S.models.map((m) => `<option ${m === UI.newChat.model ? 'selected' : ''}>${m}</option>`).join('')}</select></label>${UI.newChat.err ? `<span class="err" style="font-size:11px">${esc(UI.newChat.err)}</span>` : ''}<span class="faint" style="font-size:11px">Enter starts the agent</span></div></div></section>`;
}
export function chatsHTML() {
  const open = curChats().filter((id) => inWf(A(id))); // ids from storage may not have arrived yet
  $('#chatn').textContent = open.length ? `${open.length} open` : '';
  $('#charr').hidden = open.length < 2;
  if (!open.length && !UI.newChat) return '<div class="empty">Click a box in the discussion flow to open its chat here.</div>';
  shown.splice(0, shown.length, ...open);
  const cols = open.map((id) => colHTML(id));
  if (UI.newChat) cols.unshift(newColHTML());
  return `<div class="chcols" style="--n:${UI.cols || Math.min(cols.length, 3)}">${cols.join('')}</div><div class="chgrip" role="separator" aria-orientation="horizontal" aria-label="Chat height" aria-valuenow="${UI.chatH}" tabindex="0" title="Drag to change chat height; double-click to reset"></div>`;
}
// Every chat column shares one height, kept across reloads. The variable sits on #chats so re-renders keep it.
export function setChatH(h, save) {
  UI.chatH = Math.round(Math.min(Math.max(h, 200), Math.max(200, innerHeight - 40)));
  $('#chats').style.setProperty('--chat-h', UI.chatH + 'px');
  const g = $('#chats .chgrip'); if (g) g.setAttribute('aria-valuenow', UI.chatH);
  if (save) store.set('floss.chatH', UI.chatH);
}
// first: put a newly opened chat in the first column, where the new-agent chat it replaces sat.
export function openChat(id, first) {
  if (A(id) && !inWf(A(id))) switchWf(A(id).wf); // from a row pinned in from another workflow: go there first
  if (inBlock(id)) return blkShow(`c:${id}`); // a block of its own: show that block
  const l = curChats().filter((x) => inWf(A(x)));
  if (!l.includes(id)) first ? l.unshift(id) : l.push(id); // never replaces a chat: past a row's columns, chats wrap onto the next row
  setChats(l);
  render(true);
  requestAnimationFrame(() => { const c = document.querySelector(`[data-col="${CSS.escape(id)}"]`); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); flash(c); } });
}
export function flash(el) { el.classList.remove('fflash'); void el.offsetWidth; el.classList.add('fflash'); }
// An agent in another workflow (linked by send_to) is shown there: switch to its workflow, and to Brainstorm (the live view,
// where the flow is) when the view it was left on does not show the flow.
export function jump(id) {
  const a = S.agents[id], box = () => document.querySelector(`#flow [data-box="${CSS.escape(id)}"]`);
  if (a && a.wf !== UI.wf) {
    switchWf(a.wf);
    if (!(box() && box().offsetParent) && curPhase()) { setWf({ phase: 0 }); render(true); phasesPaint(); }
  }
  const el = box();
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flash(el);
}

/* ---------- events ---------- */
// A click anywhere in a chat that isn't on a control puts the cursor in its message box, so you can just start typing.
// Not after selecting text (the selection would be lost) and not inside the header or the floating panels.
document.addEventListener('click', (e) => {
  const col = e.target.closest && e.target.closest('.chcol');
  if (!col || e.target.closest('button, a, input, textarea, select, label, summary, [data-act], [contenteditable], header') || String(getSelection())) return;
  const t = col.querySelector('textarea[data-draft]');
  if (t && document.activeElement !== t) t.focus({ preventScroll: true });
});

// AskUserQuestion's form: a pick or your own text is kept in ASK. On a one-pick question, your own text and a pick replace each other.
function askInput(t) {
  const s = ((ASK[t.dataset.ask] ||= {})[t.dataset.q] ||= {}), box = t.closest('fieldset');
  if (t.dataset.other) { s.other = t.value; if (t.value && box.querySelector('input[type=radio]')) { s.pick = []; box.querySelectorAll('input[type=radio]').forEach((r) => { r.checked = false; }); } }
  else if (t.type === 'radio') { s.pick = [t.value]; s.other = ''; box.querySelector('[data-other]').value = ''; }
  else s.pick = [...box.querySelectorAll('input[type=checkbox]:checked')].map((c) => c.value);
}
document.addEventListener('input', (e) => { if (e.target.dataset && e.target.dataset.ask) askInput(e.target); });
document.addEventListener('change', (e) => { if (e.target.dataset && e.target.dataset.ask && !e.target.dataset.other) askInput(e.target); });

on('askans', (b, id, e) => {
  const rid = b.dataset.rid, it = A(id).items.find((x) => x && x.rid === rid), sel = ASK[rid] || {}, answers = {};
  it.qs.forEach((q, i) => { const s = sel[i] || {}, v = [...(s.pick || []), ...(s.other && s.other.trim() ? [s.other.trim()] : [])].join(', '); if (v) answers[q.question] = v; });
  if (!Object.keys(answers).length) return alert('Pick or write an answer first.');
  b.disabled = true;
  return post(`/api/agents/${id}/permit`, { rid, allow: true, answers }).then(() => { delete ASK[rid]; }, (er) => { b.disabled = false; alert(er.message); });
});
on('open', (b, id, e) => { return openChat(id); });
on('bgtask', (b, id, e) => { return openVisual(`task:${id}\n${b.dataset.tid}`); });
on('permit', (b, id, e) => { b.disabled = true; return post(`/api/agents/${id}/permit`, { rid: b.dataset.rid, allow: !!b.dataset.allow, always: !!b.dataset.always }).catch((er) => { b.disabled = false; alert(er.message); }); });
on('chblk', (b, id, e) => {
  return pickPlace(`“${A(id).title}”`, (col) => {
    setChats(curChats().filter((x) => x !== id));
    chatSection(`c:${id}`); addBlock(`c:${id}`, 'chats', col);
    render(true);
    return openChat(id);
  });
});
on('chback', (b, id, e) => { delete UI.fbh[`c:${id}`]; store.set('floss.fbh', UI.fbh); setLayout(UI.lay.filter((p) => p.id !== `c:${id}`)); return openChat(id); });
on('close', (b, id, e) => { if (id === 'new') { UI.newChat = null; delete UI.drafts.new; delete UI.atts.new; return render(true); } setChats(curChats().filter((x) => x !== id)); return render(true); });
on('jump', (b, id, e) => { e.stopPropagation(); return jump(id); });
on('new', (b, id, e) => { return openNew(); });
on('rename', (b, id, e) => { return openDlg({ kind: 'rename', id }); });
on('sub', (b, id, e) => { return openDlg({ kind: 'sub', id }); });
on('connect', (b, id, e) => { return openDlg({ kind: 'connect', id }); });
