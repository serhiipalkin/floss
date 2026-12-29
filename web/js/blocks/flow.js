import { famAt, fst, kidsOf, kindLabel, nameOf, owned, roots } from '../agents.js';
import { favBtn } from './favs.js';
import { render } from '../render.js';
import { on } from '../router.js';
import { S, UI, curChats, inBlock } from '../state.js';
import { I, esc, store } from '../util.js';

/* ---------- flow ---------- */
export function chips(a) {
  const per = {};
  for (const l of S.links) {
    if (l.from === a.id) (per[l.to] ||= { s: 0, r: 0 }).s += l.n;
    if (l.to === a.id) (per[l.from] ||= { s: 0, r: 0 }).r += l.n;
  }
  const h = Object.entries(per).map(([o, c]) => {
    const w = S.agents[o] && S.agents[o].wf !== a.wf && S.workflows.find((x) => x.id === S.agents[o].wf), where = w ? ` in ${w.name}` : '';
    return `<button class="flk" data-act="jump" data-id="${esc(o)}" title="Sent ${c.s}, received ${c.r} by send_to. Show ${esc(o)}${esc(where)}">↔ ${esc(o)}${esc(where)} · ${c.s + c.r}</button>`;
  }).join('');
  return h ? `<div class="fchips">${h}</div>` : '';
}
export function boxActs(a, cls) {
  const c = cls ? ` class="${cls}"` : '';
  return owned(a) ? `<button${c} data-act="sub" data-id="${a.id}" aria-label="New sub-agent" title="New sub-agent">${I('branch')}<span class="bl">New sub-agent</span></button><button${c} data-act="connect" data-id="${a.id}" aria-label="Connect" title="Connect">${I('link')}<span class="bl">Connect</span></button>` : '';
}
// Archiving is cosmetic and page-only: the box (and its sub-agents) leaves the flow; the agent itself is untouched.
export const isArch = (a) => !!UI.arch[a.id];
export const inFlow = (a) => UI.showArch || !isArch(a);
export const archBtnHTML = (act, id, on, tip) => on ? `<button data-act="${act}" data-id="${id}" aria-label="Unarchive" title="Unarchive">${I('archive')}<span class="bl">Unarchive</span></button>` : `<button data-act="${act}" data-id="${id}" aria-label="Archive" title="${tip}">${I('archive')}<span class="bl">Archive</span></button>`;
export const archBtn = (a) => archBtnHTML('arch', a.id, isArch(a), 'Archive: hide this box and its sub-agents');
export const archCls = (a) => isArch(a) ? ' arch' : '';
// The Show/Hide archived toggle in a block header; n = archived items there, act flips `on`.
export function archToggleHTML(n, on, act) {
  const l = `${on ? 'Hide' : 'Show'} archived${n ? ' · ' + n : ''}`;
  return `<button class="farch" data-act="${act}" aria-pressed="${on}" aria-label="${l}" title="${l}"${n ? '' : ' disabled'}>${I(on ? 'eyeoff' : 'eye')}<span class="bl">${l}</span></button>`;
}
export function topBox(a) {
  const n = kidsOf(a.id).length;
  return `<article class="fbox${archCls(a)}${(curChats().includes(a.id) || inBlock(a.id)) ? ' sel' : ''}" data-box="${a.id}" data-act="open" data-id="${a.id}" tabindex="0" aria-label="${esc(a.id)}: ${esc(a.title)}. Open in chat">
    <div class="fhead"><span class="fav">${I('terminal')}</span><span style="flex:1;min-width:0"><b class="ell" title="${esc(a.title)}">${esc(a.title)}</b><small class="ell">${esc(a.id)} · ${esc(a.model)} · ${kindLabel(a)}</small></span>${fst(a)}</div>
    <div class="fsum">${esc(a.activity)}</div>${hitHTML(a)}${chips(a)}
    <div class="ffoot">${I('branch')}${n} sub-agent${n === 1 ? '' : 's'}<span class="sp"></span>${boxActs(a)}${favBtn(a.id, 'chat', a.title, 1)}${archBtn(a)}</div></article>`;
}
export function miniBox(a) {
  const b = a.kind === 'builtin', acts = boxActs(a) + favBtn(a.id, 'chat', a.title, 1) + archBtn(a);
  return `<article class="fbox fmini${b ? ' builtin' : ''}${archCls(a)}${(curChats().includes(a.id) || inBlock(a.id)) ? ' sel' : ''}" data-box="${a.id}" data-act="open" data-id="${a.id}" tabindex="0" aria-label="${esc(nameOf(a))}: ${esc(a.title)}. Open in chat">
    <div class="fhead"><span class="fav">${I(b ? 'bot' : 'branch')}</span><span style="flex:1;min-width:0"><b class="ell" title="${esc(a.title)}">${esc(a.title)}</b><small class="ell">${b ? esc(a.subtype || 'Sub-agent') + ' · started by ' + esc(a.parent) : esc(a.id) + ' · forked from ' + esc(a.parent) + ' · ' + esc(a.model)} · ${esc(a.activity)}</small></span>${fst(a)}</div>
    ${hitHTML(a)}${chips(a)}${acts ? `<div class="ffoot"><span class="sp"></span>${acts}</div>` : ''}</article>`;
}
/* search: a chat matches when every word is somewhere in its title, task or messages (not tool calls); boxes on the way to a match stay */
export const terms = () => UI.q.toLowerCase().split(/\s+/).filter(Boolean);
// Tool calls are left out: their names and output (ToolSearch, shell commands) drown real matches.
export const itemText = (it) => it.k === 'tool' ? '' : it.shown || it.text || '';
export const hayOf = (a) => [a.title, a.task, a.prompt, ...a.items.map(itemText)].filter(Boolean).join('\n').toLowerCase();
export const matches = (a) => { const t = terms(); if (!t.length) return true; const h = hayOf(a); return t.every((w) => h.includes(w)); };
export const shownInFlow = (a) => inFlow(a) && (matches(a) || kidsOf(a.id).some(shownInFlow));
export const mark = (s, t) => s.split(new RegExp(`(${t.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join('');
// The line shown under a matching box: your latest message with a match, else the latest other message, else the title or task.
export function hitHTML(a) {
  const t = terms(); if (!t.length || !matches(a)) return '';
  const has = (s) => s && t.some((w) => s.toLowerCase().includes(w));
  const rev = a.items.slice().reverse(), mine = rev.find((it) => it.k === 'user' && has(itemText(it))), other = !mine && rev.find((it) => it.k !== 'user' && has(itemText(it)));
  const it = mine || other, src = it ? itemText(it) : [a.title, a.task, a.prompt].find(has);
  if (!src) return '';
  const flat = src.replace(/\s+/g, ' '), i = Math.max(0, Math.min(...t.map((w) => flat.toLowerCase().indexOf(w)).filter((n) => n >= 0)) - 40);
  const snip = (i ? '…' : '') + flat.slice(i, i + 160) + (flat.length > i + 160 ? '…' : '');
  return `<div class="fhit"><b>${mine ? 'You' : other ? 'In chat' : 'Task'}:</b> ${mark(snip, t)}</div>`;
}
export const subTree = (id) => kidsOf(id).filter(shownInFlow).map((k) => { const t = subTree(k.id); return `<div class="fnode">${miniBox(k)}${t ? `<div class="frows">${t}</div>` : ''}</div>`; }).join('');
export const flowSortHTML = () => `<span class="seg" role="group" aria-label="Sort">${[[0, 'Recent', 'Lanes with the latest activity first'], [1, 'Name', 'Lanes by agent name, A to Z']].map(([n, t, tip]) => `<button data-act="seg" data-k="fSort" data-n="${n}" aria-pressed="${UI.fSort === n}" title="${tip}">${t}</button>`).join('')}</span>`;
export function flowHTML() {
  if (!roots().length) return `<div class="empty">No agents yet. <button class="pri" data-act="new">New agent</button></div>`;
  const R = roots().filter(shownInFlow).sort(UI.fSort ? (a, b) => a.title.localeCompare(b.title) : (a, b) => famAt(b) - famAt(a));
  if (!R.length && !roots().some(inFlow)) return `<div class="empty">Every agent here is archived. <button data-act="showarch">Show archived</button></div>`;
  if (!R.length) return `<div class="empty">No chats match “${esc(UI.q.trim())}”.</div>`;
  return `<div class="flanes" style="--n:${Math.min(R.length, 3)}">${R.map((r) => { const t = subTree(r.id); return `<div class="flane">${topBox(r)}<div class="frows">${t || UI.q.trim() ? t : '<div class="empty">Sub-agents show up here: forks you start, and ones the agent starts itself.</div>'}</div></div>`; }).join('')}</div>`;
}

on('arch', (b, id, e) => { if (UI.arch[id]) delete UI.arch[id]; else UI.arch[id] = true; store.set('floss.arch', UI.arch); return render(true); });
on('showarch', (b, id, e) => { UI.showArch = !UI.showArch; store.set('floss.showArch', UI.showArch); return render(true); });
