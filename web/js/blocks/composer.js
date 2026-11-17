// Composer pieces shared by agent chats and the new-agent chat: images waiting to be sent, and the button that adds them.
import { A, running } from '../agents.js';
import { fxIcon } from './files.js';
import { gget } from './graph.js';
import { base } from './repos.js';
import { closeDlg, pickImages, post, send } from '../dialogs.js';
import { render } from '../render.js';
import { on } from '../router.js';
import { S, UI, inWf } from '../state.js';
import { $, I, esc } from '../util.js';

export function thumbsHTML(id) {
  const atts = UI.atts[id] || [];
  return atts.length ? `<div class="thumbs">${atts.map((x, n) => `<span class="thumb"><img src="${x.url}" alt="Image to send"><button class="tx" data-act="attx" data-id="${id}" data-n="${n}" aria-label="Remove this image" title="Remove">×</button></span>`).join('')}</div>` : '';
}
// Visual templates to send with the next message (UI.tpl: composer id -> template ids); ones deleted or moved since drop out.
export const tplsFor = (id) => (UI.tpl[id] || []).filter((t) => S.templates.some((x) => x.id === t));
export const tchipsHTML = (ts, id) => `<div class="tchips">${ts.map((t, n) => `<span class="tchip" title="${t.gone ? 'Visual template, since deleted or moved' : `Visual template: the agent builds its visual companion pages from it${t.desc ? `. For: ${esc(t.desc)}` : ''}`}">${I('tpl')}${t.gone ? `<span class="ell">${esc(t.name)}</span>` : `<button class="flk ell" data-act="tplview" data-id="${t.id}" title="Preview it">${esc(t.name)}</button>`}${id ? `<button class="tx" data-act="tplx" data-id="${id}" data-n="${n}" aria-label="Remove ${esc(t.name)}" title="Remove">×</button>` : ''}</span>`).join('')}</div>`;
export const tplComposerHTML = (id) => { const ts = tplsFor(id).map((t) => S.templates.find((x) => x.id === t)); return ts.length ? tchipsHTML(ts, id) : ''; };
export const tplBtn = (id) => `<button class="ghost attb" data-act="tpls" data-id="${id}" title="Send a visual template with this message, so the agent builds its visual companion pages from it">${I('tpl')}Use template</button>`;
export const attachBtn = (id) => `<button class="ghost attb" data-act="attach" data-id="${id}" title="Attach images; you can also paste or drop them here">${I('image')}Attach image</button>`;
// Slash command menu, as in Claude Code: shown while the message is a lone "/word". Commands come from the CLI
// (S.commands); name prefix first, then name substring, then the description, then the name's letters in order.
// The CLI has no /resume in its list; here it opens an earlier session by id in a new chat.
const RESUME = { name: 'resume', description: 'Open a Claude Code session by its id in a new chat', argumentHint: '<session id>' };
export function slashList(id) {
  const m = (UI.drafts[id] || '').match(/^\/(\S*)$/);
  if (!m || UI.slash.off === id) return [];
  const q = m[1].toLowerCase(), inOrder = (n) => { let i = 0; for (const ch of n) if (ch === q[i]) i++; return i === q.length; };
  const rank = (c) => { const n = c.name.toLowerCase(); return n.split(':').some((x) => x.startsWith(q)) ? 0 : n.includes(q) ? 1 : (c.description || '').toLowerCase().includes(q) ? 2 : inOrder(n) ? 3 : -1; };
  return [...S.commands, RESUME].map((c) => [rank(c), c]).filter(([r]) => r >= 0).sort((x, y) => x[0] - y[0]).map(([, c]) => c);
}
// The menu under a message box: rows of [name HTML, description HTML]; st is its state ({ id, sel }), act its click action.
export function menuHTML(id, rows, st, act, label) {
  const sel = st.id === id ? Math.min(st.sel, rows.length - 1) : 0;
  return rows.length ? `<div class="slm" role="listbox" aria-label="${label}">${rows.map(([nm, d], n) => `<div class="slr${n === sel ? ' on' : ''}" role="option" aria-selected="${n === sel}" data-act="${act}" data-id="${id}" data-n="${n}"><span class="slp" aria-hidden="true">${n === sel ? '❯' : ''}</span><span class="sln">${nm}</span><span class="sld">${d}</span></div>`).join('')}</div>` : '';
}
export const slashHTML = (id) => menuHTML(id, slashList(id).map((c) => [`/${esc(c.name)}${c.argumentHint ? ` <span class="faint">${esc(c.argumentHint)}</span>` : ''}`, esc(c.description || '')]), UI.slash, 'slash', 'Commands');
// "@" mentions, as in Claude Code: while the word at the caret starts with "@", a menu lists this workflow's docs and visuals and
// every file in its folders (GET /api/fs/find, read again after 10 s); picking one puts its path in the message, relative to the
// repo when it is in it, quoted when it has a space. The agent reads it with its own tools. UI.at: { id, sel, start, end, q }.
export const FIND = { wf: null, t: 0, roots: [], err: '' };
export function findLoad() {
  const wf = UI.wf;
  if (!wf || (FIND.wf === wf && Date.now() - FIND.t < 10000)) return;
  Object.assign(FIND, { wf, t: Date.now() });
  gget(`/api/fs/find?wf=${encodeURIComponent(wf)}`).then((j) => { if (FIND.wf === wf) Object.assign(FIND, { roots: j.roots, err: '' }); render(); })
    .catch((e) => { Object.assign(FIND, { t: 0, err: e.message }); render(); });
}
export const mentionOf = (file) => { const p = file.startsWith(S.repo + '/') ? file.slice(S.repo.length + 1) : file; return /\s/.test(p) ? `@"${p}"` : `@${p}`; };
export function atList(id) {
  const st = UI.at;
  if (st.id !== id) return [];
  const q = st.q.toLowerCase(), seen = new Set(), out = [];
  const add = (kind, file, title, t) => { if (!seen.has(file)) { seen.add(file); out.push({ kind, file, title, t }); } };
  for (const [kind, l] of [['Visual', S.visuals], ['Doc', S.docs]]) for (const v of l) if (inWf(A(v.agent))) add(kind, v.file, v.title, v.t);
  if (FIND.wf === UI.wf) for (const r of FIND.roots) for (const f of r.files) add('File', `${r.root}/${f}`, base(f), 0);
  // A bare "@" lists docs and visuals, newest first; a query scores every row by its path and, for docs and visuals, its title.
  const score = (x) => { if (!q) return x.kind === 'File' ? null : 0;
    const p = fuzzy(q, mentionOf(x.file).slice(1)), t = x.kind === 'File' ? null : fuzzy(q, x.title);
    return p === null ? t : t === null ? p : Math.max(p, t); };
  return out.map((x) => [score(x), x]).filter(([r]) => r !== null)
    .sort((a, b) => b[0] - a[0] || (a[1].kind === 'File') - (b[1].kind === 'File') || b[1].t - a[1].t || a[1].file.length - b[1].file.length)
    .slice(0, 50).map(([, x]) => x);
}
// Fuzzy match, like fzf and VS Code's quick open: the query's letters in order anywhere in s, scored by the best way to place them.
// A letter scores more at the start of a word (after / - _ . or a space, or a capital after a lower-case letter) and a little more in
// the file name; a run of letters right after each other keeps the bonus of the letter that starts it (at least 4), so "read" finds
// README before "-reach-d"; a gap between two matched letters costs 3, plus 1 for each skipped letter after the first.
// null when the letters are not all there. q is lower case.
export function fuzzy(q, s) {
  const l = s.toLowerCase(), n = l.length, m = q.length, nameAt = s.lastIndexOf('/') + 1;
  for (let i = 0, j = 0; i < m; i++, j++) if ((j = l.indexOf(q[i], j)) < 0) return null; // cheap check before scoring
  const bonus = (j) => { const p = s[j - 1]; return (!j || '/-_. '.includes(p) ? 8 : p === p.toLowerCase() && s[j] !== s[j].toLowerCase() ? 7 : 0) + (j >= nameAt ? 2 : 0); };
  // M[j]: best score with the letters so far placed and the last one at j; R[j]: the bonus of the run that letter is in.
  // P: the best M[k] + k with k at least two before j, so a jump from k costs 3 + (j - k - 2) without looking at every k.
  let M = [], R = [];
  for (let i = 0; i < m; i++) {
    const nm = new Array(n).fill(-Infinity), nr = new Array(n).fill(0);
    for (let j = i, P = -Infinity; j < n; j++) {
      if (i && j >= 2) P = Math.max(P, M[j - 2] + j - 2);
      if (l[j] !== q[i]) continue;
      const b = bonus(j), run = i ? M[j - 1] + 1 + Math.max(b, R[j - 1], 4) : -Infinity, jump = (i ? P - j : 1) + b;
      if (run >= jump) { nm[j] = run; nr[j] = R[j - 1]; } else { nm[j] = jump; nr[j] = b; }
    }
    M = nm; R = nr;
  }
  return Math.max(...M); // letters after the last match cost nothing
}
export const atHTML = (id) => menuHTML(id, atList(id).map((x) => [`${fxIcon(base(x.file))}${esc(x.title)}`, `${x.kind === 'File' ? '' : `${x.kind} · `}${esc(mentionOf(x.file).slice(1))}`]), UI.at, 'at', 'Files, docs and visuals')
  + (UI.at.id === id && FIND.err ? `<div class="slm err" style="font-size:11px">Files can't be listed: ${esc(FIND.err)}</div>` : '');
export function pickAt(id, n) {
  const x = atList(id)[n], { start, end } = UI.at, d = UI.drafts[id] || '';
  UI.at = {};
  if (!x) return render(true);
  const m = mentionOf(x.file) + ' ';
  UI.drafts[id] = d.slice(0, start) + m + d.slice(end);
  render(true);
  const t = document.querySelector(`[data-draft="${CSS.escape(id)}"]`); if (t) t.setSelectionRange(start + m.length, start + m.length);
}
// The "@" token the caret is in, after typing: opens, narrows or closes the menu.
export function atTrack(t) {
  const id = t.dataset.draft, c = t.selectionStart, m = t.selectionEnd === c && t.value.slice(0, c).match(/(?:^|\s)@([^\s@]*)$/);
  if (m) { UI.at = { id, sel: 0, start: c - m[1].length - 1, end: c, q: m[1] }; findLoad(); return true; }
  if (UI.at.id === id) { UI.at = {}; return true; }
  return false;
}
// Tab or a click fills the command in; Enter also sends it unless it needs an argument. Optional ones are hinted
// "[name]" or "<optional …>" (/clear, /compact).
export const needsArg = (c) => !!c.argumentHint && !/^\[|optional/i.test(c.argumentHint);
export function pickSlash(id, n, run) {
  const c = slashList(id)[n];
  if (!c) return;
  UI.slash = { id: null, sel: 0, off: null };
  if (run && !needsArg(c)) { UI.drafts[id] = '/' + c.name; return send(id); }
  UI.drafts[id] = `/${c.name} `;
  render(true);
}
// Message history, as in the terminal: Up on the first line of the message box brings back your earlier messages to this
// agent, newest first; Down goes back toward the newest and then to what you were typing. UI.hist: id -> { i, saved }.
export const histOf = (id) => { const a = A(id), l = [];
  for (const it of (a && a.items) || []) { const t = !it.pulled && it.k === 'user' && it.from === 'you' && (it.shown || it.text || '').trim(); if (t && t !== l[l.length - 1]) l.push(t); }
  return l; };
export function histStep(t, up) {
  const id = t.dataset.draft, l = histOf(id), h = UI.hist[id] || { i: 0, saved: UI.drafts[id] || '' }, i = h.i + (up ? 1 : -1);
  if (i > l.length || i < 0 || (!up && !h.i)) return false;
  if (i) { UI.hist[id] = { i, saved: h.saved }; UI.drafts[id] = l[l.length - i]; } else { delete UI.hist[id]; UI.drafts[id] = h.saved; }
  render(true);
  const n = document.querySelector(`[data-draft="${CSS.escape(id)}"]`), at = up ? 0 : n.value.length; n.setSelectionRange(at, at);
  return true;
}
export const histHTML = (id) => { const h = UI.hist[id];
  if (!h) return queuedOf(id).length ? `<div class="hist faint"><button class="flk" data-act="unqueue" data-id="${esc(id)}">Edit queued messages</button> · or press ↑</div>` : '';
  const n = histOf(id).length;
  return `<div class="hist faint">History ${n - h.i + 1}/${n} · ↑ older · ↓ newer</div>`; };
// Permission mode, as Claude Code's footer shows it; Shift+Tab in the message box (or a click) goes to the next, in the CLI's
// order. A running agent switches at once; a stopped one starts in the mode you picked when it resumes.
const MODES = { default: 'Manual mode', acceptEdits: '⏵⏵ Accept edits on', plan: '⏸ Plan mode on', auto: '⏵⏵ Auto mode on' };
const modeOf = (a) => (running(a) ? a.mode : a.permMode || a.mode) || 'default';
export const modeBtn = (a) => { const m = modeOf(a);
  return `<button class="ghost pmode" data-act="pmode" data-id="${esc(a.id)}" data-mode="${esc(m)}" title="Permission mode${running(a) ? '' : ', used when it resumes'}. Click or Shift+Tab to switch">${esc(MODES[m] || m)} <span class="faint">(Shift+Tab to cycle)</span></button>`; };
export function cycleMode(id) {
  const a = A(id), l = Object.keys(MODES), mode = l[(l.indexOf(modeOf(a)) + 1) % l.length];
  return post(`/api/agents/${id}/mode`, { mode }).catch((er) => alert(er.message));
}
// Queued messages, as in Claude Code: Up (or "Edit queued messages") takes your messages still waiting for the agent's turn out
// of the queue and into the message box, oldest first, above what you were typing, with their images and visual templates.
export const queuedOf = (id) => ((A(id) || {}).items || []).filter((it) => it.queued && it.k === 'user' && it.from === 'you');
export async function unqueue(id) {
  let msgs;
  try { ({ msgs } = await post(`/api/agents/${id}/unqueue`, {})); } catch (e) { return alert(e.message); }
  if (!msgs.length) return render(true);
  const atts = await Promise.all(msgs.flatMap((m) => m.imgs).map(async (n) => {
    const b = await (await fetch(`/images/${n}`)).blob(), url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
    return { type: b.type, url, data: url.slice(url.indexOf(',') + 1) };
  }));
  UI.drafts[id] = [...msgs.map((m) => m.text), UI.drafts[id] || ''].filter((t) => t && t.trim()).join('\n');
  UI.atts[id] = [...atts, ...(UI.atts[id] || [])];
  UI.tpl[id] = [...new Set([...msgs.flatMap((m) => m.tpls), ...tplsFor(id)])];
  delete UI.hist[id];
  render(true);
  const t = document.querySelector(`[data-draft="${CSS.escape(id)}"]`); if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(t.value.length, t.value.length); }
}

on('use', (b, id, e) => { UI.use[id] = !UI.use[id]; return render(true); });
on('send', (b, id, e) => { return send(id); });
on('unqueue', (b, id, e) => { return unqueue(id); });
on('pmode', (b, id, e) => { return cycleMode(id); });
on('sendnow', (b, id, e) => { return post(`/api/agents/${id}/sendnow`, { i: +b.dataset.n }).catch((er) => alert(er.message)); });
on('slash', (b, id, e) => { return pickSlash(id, +b.dataset.n); });
on('at', (b, id, e) => { return pickAt(id, +b.dataset.n); });
on('attach', (b, id, e) => { return pickImages(id); });
on('attx', (b, id, e) => { UI.atts[id].splice(+b.dataset.n, 1); return render(true); });
on('tplx', (b, id, e) => { UI.tpl[id] = tplsFor(id); UI.tpl[id].splice(+b.dataset.n, 1); return render(true); });
on('tpluse', (b, id, e) => { { const f = UI.dlg.for; UI.tpl[f] = [...tplsFor(f), id]; closeDlg(); render(true); return requestAnimationFrame(() => { const t = $(`[data-draft="${CSS.escape(f)}"]`); if (t) t.focus({ preventScroll: true }); }); } });
