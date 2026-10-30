const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ICON = {
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  branch: '<line x1="6" y1="3" x2="6" y2="15"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M18 9a9 9 0 0 1-9 9"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="2"/><path d="M12 8V4"/><circle cx="9" cy="14" r="1"/><circle cx="15" cy="14" r="1"/>',
  up: '<line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/>',
  square: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><polyline points="14 3 14 8 19 8"/>',
  pin: '<line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>',
  archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><line x1="10" y1="12" x2="14" y2="12"/>',
  eyeoff: '<path d="M10.7 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-2.2 3.2M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/><line x1="2" y1="2" x2="22" y2="22"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  diamond: '<path d="M12 2 22 12 12 22 2 12z"/>',
  out: '<polyline points="20 6 9 17 4 12"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2"/>',
  tpl: '<rect x="3" y="3" width="18" height="7" rx="1"/><rect x="3" y="14" width="9" height="7" rx="1"/><rect x="16" y="14" width="5" height="7" rx="1"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  tri: '<path d="M8 4l10 8-10 8z"/>',
  fopen: '<path d="M4 19V6a1 1 0 0 1 1-1h4l2 2h7a1 1 0 0 1 1 1v2"/><path d="M4 19l2.6-7.3A1 1 0 0 1 7.5 11H21l-2.8 7.3a1 1 0 0 1-.9.7z"/>',
  foldh: '<path d="M2 12h6"/><path d="M22 12h-6"/><path d="M12 2v2"/><path d="M12 8v2"/><path d="M12 14v2"/><path d="M12 20v2"/><path d="m19 9-3 3 3 3"/><path d="m5 15 3-3-3-3"/>',
  foldv: '<path d="M12 22v-6"/><path d="M12 8V2"/><path d="M4 12H2"/><path d="M10 12H8"/><path d="M16 12h-2"/><path d="M22 12h-2"/><path d="m15 19-3-3-3 3"/><path d="m15 5-3 3-3-3"/>',
  pen: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
};
const I = (n) => `<svg class="lu" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
// How the page looks is kept per workflow: these keys are stored as <key>@<workflow id>; a workflow without its own value yet starts
// from the one all workflows used to share (the plain key). Archiving, pins and the floating panel's place stay shared.
const PER_WF = /^lookout\.(coll|cColl|chatH|cols|cSort|dSort|rSort|vSort|showArch|showDArch|showVArch|fbh|fx|lw|gRepo)(\.|$)/;
const raw = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const wfKey = (k) => (PER_WF.test(k) ? `${k}@${raw.get('lookout.wf', '')}` : k);
const store = { get: (k, d) => raw.get(wfKey(k), raw.get(k, d)), set: (k, v) => raw.set(wfKey(k), v) };

// Server state (snapshot + patches over SSE) and page-only UI state.
let S = { agents: {}, links: [], workflows: [], visuals: [], docs: [], templates: [], repos: [], changes: [], runs: {}, repo: '', editor: '', commands: [], models: ['haiku'], defaultModel: 'haiku', store: '' }, live = false;
// Open chats and the viewed phase are kept per workflow, in the workflow's file on the server; only the selected workflow is local.
// cols: chat columns, 0 = one per open chat; lc: layout columns; lay: blocks in display order, each with its layout column.
const UI = { wf: store.get('lookout.wf', null), cols: store.get('lookout.cols', 0), chatH: store.get('lookout.chatH', 480), lc: store.get('lookout.lc', 1), lw: store.get('lookout.lw', {}), lay: store.get('lookout.lay', [{ id: 'chats', col: 0 }, { id: 'flow', col: 0 }, { id: 'favs', col: 5 }, { id: 'docs', col: 5 }, { id: 'vis', col: 5 }, { id: 'wdirs', col: 5 }, { id: 'files', col: 5 }, { id: 'repos', col: 5 }, { id: 'chg', col: 5 }, { id: 'tasks', col: 5 }, { id: 'graph', col: 5 }, { id: 'dec', col: 5 }, { id: 'out', col: 5 }]), coll: store.get('lookout.coll', {}), drafts: {}, atts: {}, tpl: {}, use: {}, slash: { id: null, sel: 0, off: null }, at: {}, hist: {}, dlg: null, newChat: null, q: '', arch: store.get('lookout.arch', {}), showArch: store.get('lookout.showArch', false), varch: store.get('lookout.varch', {}), showVArch: store.get('lookout.showVArch', false), showDArch: store.get('lookout.showDArch', false), fbh: store.get('lookout.fbh', {}), pins: store.get('lookout.pins', {}), favs: store.get('lookout.favs', {}), view: 0, dSort: store.get('lookout.dSort', 0), vSort: store.get('lookout.vSort', 0), rSort: store.get('lookout.rSort', 0), cSort: store.get('lookout.cSort', 0), cColl: store.get('lookout.cColl', {}) };
// Layouts saved before these blocks existed: the old combined block splits into the four, missing ones go to the last column (5 is clamped).
UI.lay = UI.lay.flatMap((p) => p.id === 'side' ? ['docs', 'vis', 'dec', 'out'].map((id) => ({ id, col: p.col })) : [p]);
for (const id of ['favs', 'docs', 'vis', 'wdirs', 'files', 'repos', 'chg', 'tasks', 'graph', 'dec', 'out']) if (!UI.lay.some((p) => p.id === id)) UI.lay.push({ id, col: 5 });
UI.lay0 = UI.lay;
// lr: each layout row's column count, top to bottom; a block's col counts across rows (row 1's columns first), so lc is their sum.
const rowsOf = (lr, n) => Array.isArray(lr) && lr.reduce((t, x) => t + x, 0) === n ? lr : [n];
UI.lr = rowsOf(store.get('lookout.lr'), UI.lc);
// cc: the folded columns (c, by index across rows) and rows (r) of this view; a new set of rows or columns unfolds them all.
const CC0 = () => ({ c: [], r: [] });
UI.cc = store.get('lookout.cc', CC0());
const curWf = () => S.workflows.find((x) => x.id === UI.wf);
const setWf = (fields) => { const w = curWf(); if (!w) return; Object.assign(w, fields); post(`/api/workflows/${w.id}`, fields).catch(() => {}); };
const curChats = () => (curWf() && curWf().openChats) || [];
const setChats = (l) => setWf({ openChats: l });
const curPhase = () => (curWf() && curWf().phase) || 0;
const inWf = (a) => a && a.wf === UI.wf;

/* ---------- phases: only Brainstorm is wired to the CLI; the rest are static mocks of what each would show ---------- */
const st = (k, t) => `<span class="st ${k}">${t}</span>`;
const li = (s, t, m) => `<li>${s}<span class="ell" style="flex:1">${t}</span>${m ? `<span class="faint" style="font-size:11px">${m}</span>` : ''}</li>`;
// A phase's mock is the body of the "mock" block on that phase's view; note says where its real data would come from.
const mpanel = (h, body, note) => ({ h, body, note });
const PH = [
  { n: 'Brainstorm' },
  { n: 'Plan', mock: () => mpanel('Plan', `<ul class="mlist">${[
      ['ok', 'Add OAuth provider config for Google and GitHub', 'from D1'], ['ok', 'PKCE helpers with S256', 'from D1'], ['run', 'Server-side login state store', 'from D2'],
      ['todo', 'Callback route and account linking', 'from D4'], ['todo', 'Migration for the Account table', 'from D2'], ['todo', 'Keep password login next to OAuth', 'from D3'], ['todo', 'Tests for login and refresh', '']]
      .map(([k, t, m]) => li(st(k, k === 'ok' ? 'Accepted' : k === 'run' ? 'Drafting' : 'Proposed'), t, m)).join('')}</ul>
      <div class="row" style="margin-top:10px"><button class="pri" disabled>Accept plan and start implementing</button><span class="faint" style="font-size:12px">Would come from the main agent's plan (TodoWrite / plan mode) and link back to brainstorm decisions.</span></div>`) },
  { n: 'Implement', mock: () => mpanel('Implement', `<ul class="mlist">${[
      ['ok', 'Step 1 · OAuth provider config', 'agent-1 · 3 files'], ['ok', 'Step 2 · PKCE helpers', 'agent-1 · 2 files'], ['run', 'Step 3 · Login state store', 'fork agent-1.1 · own worktree'], ['todo', 'Step 4 · Callback route', '']]
      .map(([k, t, m]) => li(st(k, k === 'ok' ? 'Done' : k === 'run' ? 'Working' : 'Waiting'), t, m)).join('')}</ul>
      <pre class="mock" style="margin-top:10px">auth/session-store.ts  +48 −0
routes/oauth/callback.ts  +31 −4
db/migrations/0007_login_state.sql  +12 −0</pre>`, 'Steps from the plan, each owned by an agent; edits from Edit/Write tool calls and git diff.') },
  { n: 'Test', mock: () => mpanel('Test', `<pre class="mock">$ npm test
Test Suites: 1 failed, 11 passed
Tests:       1 failed, 38 passed
  ✕ session › refresh after expiry returns 200</pre>
      <ul class="mlist" style="margin-top:10px">${li(st('bad', 'Failing'), 'session › refresh after expiry returns 200', 'agent-1 is fixing')}${li(st('ok', 'Passing'), '38 other tests', '')}</ul>`, 'Would come from Bash tool calls the agents run.') },
  { n: 'Review', mock: () => mpanel('Review', `<ul class="mlist">${[
      ['warn', 'Session cookie missing SameSite=Lax', 'middleware.ts:42'], ['ok', 'PKCE verifier stays server-side', 'auth/pkce.ts'], ['warn', 'No rate limit on /oauth/callback', 'routes/oauth/callback.ts:9']]
      .map(([k, t, m]) => li(st(k, k === 'ok' ? 'Fine' : 'Finding'), t, m)).join('')}</ul>`, 'A review sub-agent reads the diff; findings link to files and decisions.') },
  { n: 'Ship', mock: () => mpanel('Ship', `<pre class="mock">feat(auth): OAuth login with Google and GitHub

- PKCE with S256 for every provider (D1)
- Login state in a server-side store (D2)
- Password login kept alongside OAuth (D3)

7 files · 38 tests passing</pre><div class="row" style="margin-top:10px"><button class="pri" disabled>Open pull request</button><span class="faint" style="font-size:12px">PR text drafted from the decision log.</span></div>`) },
];
function phasesPaint() {
  $('#steps').innerHTML = PH.map((p, i) => (i ? '<span class="bar" aria-hidden="true"></span>' : '') + `<button class="step${i === 0 ? ' live' : ''}${i === curPhase() ? ' view' : ''}" data-act="phase" data-i="${i}" aria-current="${i === curPhase() ? 'page' : 'false'}" title="${i === 0 ? 'Live: driven by the Claude Code CLI' : 'Mock: static example'}"><span class="dot" aria-hidden="true"></span>${p.n}</button>`).join('');
  const p = curPhase(), m = p && PH[p].mock();
  if (m) { const b = $('#live [data-blk="mock"]'); b.setAttribute('aria-label', m.h); $('#mockh').textContent = m.h; $('#mockn').textContent = m.note || ''; $('#b-mock').innerHTML = m.body; }
  if (p !== UI.view || UI.layWf !== UI.wf) viewLoad(p);
}

const A = (id) => S.agents[id];
const owned = (a) => a && a.kind !== 'builtin';
const running = (a) => owned(a) && a.pid;
const byAge = (x, y) => x.created - y.created;
const roots = () => Object.values(S.agents).filter((a) => a.kind === 'top' && inWf(a)).sort(byAge);
const kidsOf = (id) => Object.values(S.agents).filter((a) => a.parent === id && a.kind !== 'top').sort(byAge);
const STATUS = { working: 'Working', waiting: 'Waiting for a message', done: 'Done', error: 'Error', stopped: 'Stopped' };
const fst = (a) => `<span class="fst ${a.status}" title="${STATUS[a.status] || a.status}" role="img" aria-label="${STATUS[a.status] || a.status}"></span>`;
const kindLabel = (a) => a.kind === 'top' ? 'Agent you started' : a.kind === 'fork' ? `Forked sub-agent of ${a.parent}` : `Built-in ${a.subtype || ''} sub-agent of ${a.parent.includes('~') ? 'a sub-agent' : a.parent}`;
const rootOf = (a) => { while (a && a.kind !== 'top' && A(a.parent)) a = A(a.parent); return a; };
// Related chats: shown = the open chats in column order, so badges can name a chat's column.
let shown = [];
const famOf = (a) => { const i = roots().indexOf(rootOf(a)); return i < 0 ? 0 : i % 4 + 1; };
const nb = (id, cls) => { const k = shown.indexOf(id) + 1; return k && shown.length > 1 ? `<span class="nb${cls ? ' ' + cls : ''}" title="Chat ${k}">${k}</span>` : ''; };
const nameOf = (a) => a.kind === 'builtin' ? (a.subtype || 'Sub-agent') : a.id;
const usageText = (a) => { const u = a.usage; if (!u) return '';
  if (a.kind === 'builtin') return `${u.total_tokens} tokens · ${u.tool_uses} tool use${u.tool_uses === 1 ? '' : 's'} · ${(u.duration_ms / 1000).toFixed(1)}s`;
  return `$${(u.cost ?? 0).toFixed(4)} list price · turns ${u.turns} · in ${u.in} / out ${u.out} / cache read ${u.cacheRead} / write ${u.cacheWrite}`; };

/* ---------- flow ---------- */
function chips(a) {
  const per = {};
  for (const l of S.links) {
    if (l.from === a.id) (per[l.to] ||= { s: 0, r: 0 }).s += l.n;
    if (l.to === a.id) (per[l.from] ||= { s: 0, r: 0 }).r += l.n;
  }
  const h = Object.entries(per).map(([o, c]) => `<button class="flk" data-act="jump" data-id="${esc(o)}" title="Sent ${c.s}, received ${c.r} by send_to. Show ${esc(o)}">↔ ${esc(o)} · ${c.s + c.r}</button>`).join('');
  return h ? `<div class="fchips">${h}</div>` : '';
}
function boxActs(a, cls) {
  const c = cls ? ` class="${cls}"` : '';
  return owned(a) ? `<button${c} data-act="sub" data-id="${a.id}" aria-label="New sub-agent" title="New sub-agent">${I('branch')}<span class="bl">New sub-agent</span></button><button${c} data-act="connect" data-id="${a.id}" aria-label="Connect" title="Connect">${I('link')}<span class="bl">Connect</span></button>` : '';
}
// Archiving is cosmetic and page-only: the box (and its sub-agents) leaves the flow; the agent itself is untouched.
const isArch = (a) => !!UI.arch[a.id];
const inFlow = (a) => UI.showArch || !isArch(a);
const archBtnHTML = (act, id, on, tip) => on ? `<button data-act="${act}" data-id="${id}" aria-label="Unarchive" title="Unarchive">${I('archive')}<span class="bl">Unarchive</span></button>` : `<button data-act="${act}" data-id="${id}" aria-label="Archive" title="${tip}">${I('archive')}<span class="bl">Archive</span></button>`;
const archBtn = (a) => archBtnHTML('arch', a.id, isArch(a), 'Archive: hide this box and its sub-agents');
const archCls = (a) => isArch(a) ? ' arch' : '';
// The Show/Hide archived toggle in a block header; n = archived items there, act flips `on`.
function archToggleHTML(n, on, act) {
  const l = `${on ? 'Hide' : 'Show'} archived${n ? ' · ' + n : ''}`;
  return `<button class="farch" data-act="${act}" aria-pressed="${on}" aria-label="${l}" title="${l}"${n ? '' : ' disabled'}>${I(on ? 'eyeoff' : 'eye')}<span class="bl">${l}</span></button>`;
}
function topBox(a) {
  const n = kidsOf(a.id).length;
  return `<article class="fbox${archCls(a)}${curChats().includes(a.id) ? ' sel' : ''}" data-box="${a.id}" data-act="open" data-id="${a.id}" tabindex="0" aria-label="${esc(a.id)}: ${esc(a.title)}. Open in chat">
    <div class="fhead"><span class="fav">${I('terminal')}</span><span style="flex:1;min-width:0"><b class="ell" title="${esc(a.title)}">${esc(a.title)}</b><small class="ell">${esc(a.id)} · ${esc(a.model)} · ${kindLabel(a)}</small></span>${fst(a)}</div>
    <div class="fsum">${esc(a.activity)}</div>${hitHTML(a)}${chips(a)}
    <div class="ffoot">${I('branch')}${n} sub-agent${n === 1 ? '' : 's'}<span class="sp"></span>${boxActs(a)}${favBtn(a.id, 'chat', a.title, 1)}${archBtn(a)}</div></article>`;
}
function miniBox(a) {
  const b = a.kind === 'builtin', acts = boxActs(a) + favBtn(a.id, 'chat', a.title, 1) + archBtn(a);
  return `<article class="fbox fmini${b ? ' builtin' : ''}${archCls(a)}${curChats().includes(a.id) ? ' sel' : ''}" data-box="${a.id}" data-act="open" data-id="${a.id}" tabindex="0" aria-label="${esc(nameOf(a))}: ${esc(a.title)}. Open in chat">
    <div class="fhead"><span class="fav">${I(b ? 'bot' : 'branch')}</span><span style="flex:1;min-width:0"><b class="ell" title="${esc(a.title)}">${esc(a.title)}</b><small class="ell">${b ? esc(a.subtype || 'Sub-agent') + ' · started by ' + esc(a.parent) : esc(a.id) + ' · forked from ' + esc(a.parent) + ' · ' + esc(a.model)} · ${esc(a.activity)}</small></span>${fst(a)}</div>
    ${hitHTML(a)}${chips(a)}${acts ? `<div class="ffoot"><span class="sp"></span>${acts}</div>` : ''}</article>`;
}
/* search: a chat matches when every word is somewhere in its title, task or messages (not tool calls); boxes on the way to a match stay */
const terms = () => UI.q.toLowerCase().split(/\s+/).filter(Boolean);
// Tool calls are left out: their names and output (ToolSearch, shell commands) drown real matches.
const itemText = (it) => it.k === 'tool' ? '' : it.shown || it.text || '';
const hayOf = (a) => [a.title, a.task, a.prompt, ...a.items.map(itemText)].filter(Boolean).join('\n').toLowerCase();
const matches = (a) => { const t = terms(); if (!t.length) return true; const h = hayOf(a); return t.every((w) => h.includes(w)); };
const shownInFlow = (a) => inFlow(a) && (matches(a) || kidsOf(a.id).some(shownInFlow));
const mark = (s, t) => s.split(new RegExp(`(${t.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')).map((p, i) => i % 2 ? `<mark>${esc(p)}</mark>` : esc(p)).join('');
// The line shown under a matching box: your latest message with a match, else the latest other message, else the title or task.
function hitHTML(a) {
  const t = terms(); if (!t.length || !matches(a)) return '';
  const has = (s) => s && t.some((w) => s.toLowerCase().includes(w));
  const rev = a.items.slice().reverse(), mine = rev.find((it) => it.k === 'user' && has(itemText(it))), other = !mine && rev.find((it) => it.k !== 'user' && has(itemText(it)));
  const it = mine || other, src = it ? itemText(it) : [a.title, a.task, a.prompt].find(has);
  if (!src) return '';
  const flat = src.replace(/\s+/g, ' '), i = Math.max(0, Math.min(...t.map((w) => flat.toLowerCase().indexOf(w)).filter((n) => n >= 0)) - 40);
  const snip = (i ? '…' : '') + flat.slice(i, i + 160) + (flat.length > i + 160 ? '…' : '');
  return `<div class="fhit"><b>${mine ? 'You' : other ? 'In chat' : 'Task'}:</b> ${mark(snip, t)}</div>`;
}
const subTree = (id) => kidsOf(id).filter(shownInFlow).map((k) => { const t = subTree(k.id); return `<div class="fnode">${miniBox(k)}${t ? `<div class="frows">${t}</div>` : ''}</div>`; }).join('');
function flowHTML() {
  if (!roots().length) return `<div class="empty">No agents yet. <button class="pri" data-act="new">New agent</button></div>`;
  const R = roots().filter(shownInFlow);
  if (!R.length && !roots().some(inFlow)) return `<div class="empty">Every agent here is archived. <button data-act="showarch">Show archived</button></div>`;
  if (!R.length) return `<div class="empty">No chats match “${esc(UI.q.trim())}”.</div>`;
  return `<div class="flanes" style="--n:${Math.min(R.length, 3)}">${R.map((r) => { const t = subTree(r.id); return `<div class="flane">${topBox(r)}<div class="frows">${t || UI.q.trim() ? t : '<div class="empty">Sub-agents show up here: forks you start, and ones the agent starts itself.</div>'}</div></div>`; }).join('')}</div>`;
}

/* ---------- chats ---------- */
// Agent text is Markdown. Rendered with marked, then sanitized (it is model output); cached because chats re-render often.
const mdCache = new Map();
function md(t) {
  t = String(t ?? '');
  if (!window.marked || !window.DOMPurify) return `<p>${esc(t)}</p>`;
  const k = wfDirs().join('\n') + '\0' + t; // links depend on the workflow's folders
  if (!mdCache.has(k)) { if (mdCache.size > 2000) mdCache.clear(); mdCache.set(k, pathLinks(DOMPurify.sanitize(marked.parse(t, { gfm: true, breaks: true })))); }
  return `<div class="md">${mdCache.get(k)}</div>`;
}
// A path into one of the workflow's folders, as a link or in inline code, shows from that folder down (full path on hover),
// opens in the floating panel and has a button that copies the full path. Relative paths are from the repo, where agents run.
function pathLinks(html) {
  const tp = document.createElement('template'), home = (S.repo || '').match(/^\/(?:Users|home)\/[^/]+/);
  tp.innerHTML = html;
  for (const el of tp.content.querySelectorAll('a[href], :not(pre) > code')) {
    let raw = el.tagName === 'A' ? el.getAttribute('href') : el.textContent.trim();
    if (el.tagName === 'A') { if (/^file:\/\//.test(raw)) raw = raw.slice(7); else if (/^[a-z][\w+.-]*:|^#/i.test(raw)) continue; try { raw = decodeURI(raw); } catch {} }
    else if (!/^(~?\/|\.{1,2}\/|[\w.@-]+\/)\S*$/.test(raw)) continue;
    const [, p, line = ''] = raw.match(/^(.*?)((?::\d+(?:-\d+)?)?)$/);
    const abs = p.startsWith('/') ? p : p.startsWith('~/') ? home && home[0] + p.slice(1) : S.repo && `${S.repo}/${p}`;
    if (!abs) continue;
    const full = abs.split('/').reduce((a, x) => (x === '..' ? a.pop() : x && x !== '.' && a.push(x), a), []).join('/').replace(/^/, '/');
    const root = wfDirs().filter((d) => full === d || full.startsWith(d + '/')).sort((a, b) => b.length - a.length)[0];
    if (!root || full === root) continue;
    const rel = full.slice(root.length + 1), id = `fx:${root}\n${rel}`;
    const s = document.createElement('span');
    s.className = 'plink';
    s.innerHTML = `<a class="mono" href="/files/view?${esc(new URLSearchParams({ root, path: rel }))}" target="_blank" rel="noopener" data-act="plink" data-id="${esc(id)}" data-ref="${esc(full)}" title="${esc(full + line)}">${esc(rel + line)}</a><button class="ghost" data-act="pcopy" data-path="${esc(full + line)}" aria-label="Copy the full path" title="Copy the full path">${I('copy')}</button>`;
    el.replaceWith(s);
  }
  return tp.innerHTML;
}
// /context comes back as Markdown ("## Context Usage", then a category table); draw its summary like the CLI does, the rest as Markdown.
// Deferred tools are not in the context (the total leaves them out), so they get no cells and a faint legend line.
const CTXC = { 'System prompt': 1, 'System tools': 2, 'MCP tools': 3, 'Custom agents': 4, 'Memory files': 5, 'Skills': 6, 'Messages': 7 };
const ctxNum = (x) => parseFloat(x) * ({ k: 1e3, m: 1e6 }[x.trim().slice(-1).toLowerCase()] || 1);
function ctxHTML(t) {
  const m = /^## Context Usage\n\n\*\*Model:\*\* (.+?)\s*\n\*\*Tokens:\*\* (\S+) \/ (\S+) \((\S+)\)\n\n### Estimated usage by category\n\n\|.*\n\|[-| ]+\n((?:\|.*\n?)+)/.exec(t);
  if (!m) return null;
  const [all, model, used, max, pct, table] = m, win = ctxNum(max), cell = win / 200;
  const rows = table.trim().split('\n').map((l) => l.split('|').slice(1, -1).map((x) => x.trim())).map(([name, tok, p]) => ({ name, tok, p, n: ctxNum(tok) }));
  const cls = (r) => r.name === 'Free space' ? 'free' : r.name === 'Autocompact buffer' ? 'buf' : /deferred/.test(r.name) ? 'def' : 'c' + (CTXC[r.name] || 0);
  const sym = { free: '⛶', buf: '⛝' }, cells = [];
  for (const r of rows) if (/^c/.test(cls(r)) && r.n > 0) cells.push(...Array(Math.max(1, Math.round(r.n / cell))).fill(cls(r)));
  const buf = rows.find((r) => cls(r) === 'buf'), nb = buf ? Math.round(buf.n / cell) : 0;
  cells.push(...Array(Math.max(0, 200 - cells.length - nb)).fill('free'), ...Array(nb).fill('buf'));
  const grid = cells.slice(0, 200).map((c) => `<span class="${c}">${sym[c] || '⛁'}</span>`).join('');
  const legend = rows.map((r) => { const c = cls(r); return `<div class="${c === 'def' ? 'def' : ''}"><span class="${c}">${c === 'def' ? ' ' : sym[c] || '⛁'}</span> ${esc(r.name)}: ${esc(r.tok)} tokens (${esc(r.p)})</div>`; }).join('');
  return `<div class="ctx"><div class="ctxg" aria-hidden="true">${grid}</div><div><div>${esc(model)}</div><div>${esc(used)}/${esc(max)} tokens (${esc(pct)})</div><br><div class="faint">Estimated usage by category</div>${legend}</div></div>${t.slice(all.length).split(/\n(?=### )/).map(ctxSec).join('')}`;
}
// The sections after it (MCP tools, custom agents, memory files, skills) as the CLI's trees: grouped by source, biggest first.
const CTXS = { 'MCP Tools': ['MCP tools', '/mcp'], 'Custom Agents': ['Custom agents', '.claude/agents/'], 'Memory Files': ['Memory files', '/memory'], 'Skills': ['Skills', '/skills'] };
function ctxSec(sec) {
  const m = /^\s*### (.+)\n\n\|.*\n\|[-| ]+\n((?:\|.*\n?)+)\s*$/.exec(sec);
  if (!m) return sec.trim() ? md(sec) : '';
  const [title, path] = CTXS[m[1]] || [m[1], ''], mem = m[1] === 'Memory Files';
  const rows = m[2].trim().split('\n').map((l) => l.split('|').slice(1, -1).map((x) => x.trim()));
  // Memory files are one list by path; the rest are [name, group, tokens], grouped by that group (MCP tools by server).
  const groups = new Map();
  for (const [a, b, tok] of rows) { const g = mem ? '' : b, name = mem ? b.replace(/^\/Users\/[^/]+/, '~') : a; if (!groups.has(g)) groups.set(g, []); groups.get(g).push({ name, tok }); }
  const n = (tok) => parseFloat(tok.replace(/[^\d.km]/g, '')) * (/k$/.test(tok) ? 1e3 : 1) || 0;
  const tree = (l) => l.sort((x, y) => n(y.tok) - n(x.tok)).map((r, i) => `<div class="lk"><span class="t">${i === l.length - 1 ? '└' : '├'}</span> <b>${esc(r.name)}:</b> <span class="n">${esc(r.tok)} tokens</span></div>`).join('');
  return `<div class="ctxs"><div class="h"><b>${esc(title)}</b>${path ? `<span> · ${esc(path)}</span>` : ''}</div><br>${[...groups].map(([g, l]) => `${g ? `<div>${esc(m[1] === 'MCP Tools' ? 'Server: ' + g : g)}</div>` : ''}${tree(l)}`).join('<br>')}</div>`;
}
const time = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
// One line of the conversation, as Claude Code prints it: a marker, then the body. The time is on hover.
const ln = (cls, mk, body, at, lbl) => `<div class="ln ${cls}"${at ? ` title="${time(at)}"` : ''}><span class="mk"${lbl ? ` role="img" aria-label="${lbl}" title="${lbl}"` : ' aria-hidden="true"'}>${mk}</span><div class="lb">${body}</div></div>`;
const ASKED = { allowed: 'Allowed', always: 'Allowed, and not asked again', denied: 'Denied', withdrawn: 'No longer needed', ended: 'Not answered: the process ended' };
function itemHTML(a, it) {
  if (it.moved) return '';
  const q = it.queued ? ' <span class="qtag">Queued until its turn ends</span>' : it.dropped ? ' <span class="qtag">Not delivered</span>' : it.wasQueued ? ' <span class="faint">(was queued)</span>' : '';
  if (it.k === 'user') { const t = it.tpls ? it.shown : it.shown || it.text; return ln('you', '&gt;', `${it.tpls ? tchipsHTML(it.tpls.map((x) => ({ ...x, gone: !S.templates.some((t) => t.id === x.id) }))) : ''}${it.imgs ? `<div class="thumbs">${it.imgs.map((n) => `<a class="thumb" href="/images/${esc(n)}" target="_blank" rel="noopener" data-act="vimg" data-id="img:${esc(n)}" title="Open the image"><img src="/images/${esc(n)}" alt="Attached image"></a>`).join('')}</div>` : ''}${t ? `<p>${esc(t)}${q}</p>` : q}`, it.at); }
  if (it.k === 'msg') {
    const body = String(it.text).replace(/^(Message from [^:]+|Result from sub-agent [^:]+): /, '');
    const lbl = it.via === 'result' ? 'Result from sub-agent' : 'Message from';
    return ln('msg', '&gt;', `<div class="lh">${lbl} <button class="flk" data-act="jump" data-id="${esc(it.from)}">${esc(it.from)}</button>${q}</div>${md(body)}`, it.at);
  }
  if (it.k === 'text') return ln(it.fin ? 'fin' : '', '●', (ctxHTML(it.text) ?? md(it.text)) + (it.fin && a.kind === 'builtin' ? `<div class="fend">Returned to ${esc(a.parent)}</div>` : ''), it.at, it.fin ? 'End of turn' : '');
  if (it.k === 'tool') {
    const n = it.name && it.text.startsWith(it.name + ' ') ? it.name : '', rest = n ? it.text.slice(n.length + 1).trim() : '';
    const st = it.ok === true ? ['ok', 'Done'] : it.ok === false ? ['bad', 'Failed'] : ['run', 'Running'];
    return ln('tool ' + st[0], '●', `<div class="th">${n ? `<b>${esc(n)}</b>${rest ? `(${esc(rest)})` : ''}` : `<b>${esc(it.text)}</b>`}</div>${it.out ? `<div class="out"><span aria-hidden="true">⎿</span><code>${esc(it.out)}</code></div>` : ''}`, it.at, st[1]);
  }
  if (it.k === 'ask') {
    const done = ASKED[it.state], b = (allow, always, t, tip) => `<button${allow && !always ? ' class="pri"' : ''} data-act="permit" data-id="${esc(a.id)}" data-rid="${esc(it.rid)}" data-allow="${allow ? 1 : ''}" data-always="${always ? 1 : ''}" title="${tip}">${t}</button>`;
    return ln('ask' + (done ? '' : ' open'), '?', `<div class="th">Allow <b>${esc(it.tool)}</b>?</div><pre class="mono">${esc(it.what)}</pre>${it.why ? `<div class="faint">${esc(it.why)}</div>` : ''}${done ? `<div class="faint">${done}</div>` : `<div class="row">${b(true, false, 'Allow', 'Allow this once')}${it.always ? b(true, true, 'Allow, and don\'t ask again', 'Allow it and save the rule Claude Code suggests, as its "don\'t ask again" does') : ''}${b(false, false, 'Deny', 'Deny it; the agent is told and carries on')}</div>`}`, it.at, done ? 'Permission request' : 'Waiting for your answer');
  }
  if (it.k === 'spawn') return `<button class="ln fspawn" data-act="open" data-id="${esc(it.ref)}"><span class="mk" aria-hidden="true">●</span><span class="lb">Started ${esc(it.subtype || '')} sub-agent: <b>${esc(it.text)}</b></span></button>`;
  return `<div class="fsys">${esc(it.text)}</div>`;
}
function convHTML(a) {
  let h = '';
  if (a.kind === 'builtin') h += `<div class="fctx">${I('bot')}<span>Started by ${nb(a.parent)} <button class="flk" data-act="jump" data-id="${esc(a.parent)}">${esc(a.parent)}</button>; message it through its parent.</span></div>${a.prompt ? ln('msg', '&gt;', `<div class="lh">Prompt from ${esc(a.parent)}</div>${md(a.prompt)}`) : ''}`;
  if (a.kind === 'fork') h += `<div class="fctx">${I('branch')}<span>Forked from ${nb(a.parent)} <button class="flk" data-act="jump" data-id="${esc(a.parent)}">${esc(a.parent)}</button>'s session; each turn's result goes back to it.</span></div>`;
  h += a.items.map((it) => itemHTML(a, it)).join('');
  return h || '<div class="fsys">Nothing yet</div>';
}
// Composer pieces shared by agent chats and the new-agent chat: images waiting to be sent, and the button that adds them.
function thumbsHTML(id) {
  const atts = UI.atts[id] || [];
  return atts.length ? `<div class="thumbs">${atts.map((x, n) => `<span class="thumb"><img src="${x.url}" alt="Image to send"><button class="tx" data-act="attx" data-id="${id}" data-n="${n}" aria-label="Remove this image" title="Remove">×</button></span>`).join('')}</div>` : '';
}
// Visual templates to send with the next message (UI.tpl: composer id -> template ids); ones deleted or moved since drop out.
const tplsFor = (id) => (UI.tpl[id] || []).filter((t) => S.templates.some((x) => x.id === t));
const tchipsHTML = (ts, id) => `<div class="tchips">${ts.map((t, n) => `<span class="tchip" title="${t.gone ? 'Visual template, since deleted or moved' : `Visual template: the agent builds its visual companion pages from it${t.desc ? `. For: ${esc(t.desc)}` : ''}`}">${I('tpl')}${t.gone ? `<span class="ell">${esc(t.name)}</span>` : `<button class="flk ell" data-act="tplview" data-id="${t.id}" title="Preview it">${esc(t.name)}</button>`}${id ? `<button class="tx" data-act="tplx" data-id="${id}" data-n="${n}" aria-label="Remove ${esc(t.name)}" title="Remove">×</button>` : ''}</span>`).join('')}</div>`;
const tplComposerHTML = (id) => { const ts = tplsFor(id).map((t) => S.templates.find((x) => x.id === t)); return ts.length ? tchipsHTML(ts, id) : ''; };
const tplBtn = (id) => `<button class="ghost attb" data-act="tpls" data-id="${id}" title="Send a visual template with this message, so the agent builds its visual companion pages from it">${I('tpl')}Use template</button>`;
const attachBtn = (id) => `<button class="ghost attb" data-act="attach" data-id="${id}" title="Attach images; you can also paste or drop them here">${I('image')}Attach image</button>`;
// Slash command menu, as in Claude Code: shown while the message is a lone "/word". Commands come from the CLI
// (S.commands); name prefix first, then name substring, then the description, then the name's letters in order.
function slashList(id) {
  const m = (UI.drafts[id] || '').match(/^\/(\S*)$/);
  if (!m || UI.slash.off === id) return [];
  const q = m[1].toLowerCase(), inOrder = (n) => { let i = 0; for (const ch of n) if (ch === q[i]) i++; return i === q.length; };
  const rank = (c) => { const n = c.name.toLowerCase(); return n.split(':').some((x) => x.startsWith(q)) ? 0 : n.includes(q) ? 1 : (c.description || '').toLowerCase().includes(q) ? 2 : inOrder(n) ? 3 : -1; };
  return S.commands.map((c) => [rank(c), c]).filter(([r]) => r >= 0).sort((x, y) => x[0] - y[0]).map(([, c]) => c);
}
// The menu under a message box: rows of [name HTML, description HTML]; st is its state ({ id, sel }), act its click action.
function menuHTML(id, rows, st, act, label) {
  const sel = st.id === id ? Math.min(st.sel, rows.length - 1) : 0;
  return rows.length ? `<div class="slm" role="listbox" aria-label="${label}">${rows.map(([nm, d], n) => `<div class="slr${n === sel ? ' on' : ''}" role="option" aria-selected="${n === sel}" data-act="${act}" data-id="${id}" data-n="${n}"><span class="slp" aria-hidden="true">${n === sel ? '❯' : ''}</span><span class="sln">${nm}</span><span class="sld">${d}</span></div>`).join('')}</div>` : '';
}
const slashHTML = (id) => menuHTML(id, slashList(id).map((c) => [`/${esc(c.name)}${c.argumentHint ? ` <span class="faint">${esc(c.argumentHint)}</span>` : ''}`, esc(c.description || '')]), UI.slash, 'slash', 'Commands');
// "@" mentions, as in Claude Code: while the word at the caret starts with "@", a menu lists this workflow's docs and visuals and
// every file in its folders (GET /api/fs/find, read again after 10 s); picking one puts its path in the message, relative to the
// repo when it is in it, quoted when it has a space. The agent reads it with its own tools. UI.at: { id, sel, start, end, q }.
const FIND = { wf: null, t: 0, roots: [], err: '' };
function findLoad() {
  const wf = UI.wf;
  if (!wf || (FIND.wf === wf && Date.now() - FIND.t < 10000)) return;
  Object.assign(FIND, { wf, t: Date.now() });
  gget(`/api/fs/find?wf=${encodeURIComponent(wf)}`).then((j) => { if (FIND.wf === wf) Object.assign(FIND, { roots: j.roots, err: '' }); render(); })
    .catch((e) => { Object.assign(FIND, { t: 0, err: e.message }); render(); });
}
const mentionOf = (file) => { const p = file.startsWith(S.repo + '/') ? file.slice(S.repo.length + 1) : file; return /\s/.test(p) ? `@"${p}"` : `@${p}`; };
function atList(id) {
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
function fuzzy(q, s) {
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
const atHTML = (id) => menuHTML(id, atList(id).map((x) => [`${fxIcon(base(x.file))}${esc(x.title)}`, `${x.kind === 'File' ? '' : `${x.kind} · `}${esc(mentionOf(x.file).slice(1))}`]), UI.at, 'at', 'Files, docs and visuals')
  + (UI.at.id === id && FIND.err ? `<div class="slm err" style="font-size:11px">Files can't be listed: ${esc(FIND.err)}</div>` : '');
function pickAt(id, n) {
  const x = atList(id)[n], { start, end } = UI.at, d = UI.drafts[id] || '';
  UI.at = {};
  if (!x) return render(true);
  const m = mentionOf(x.file) + ' ';
  UI.drafts[id] = d.slice(0, start) + m + d.slice(end);
  render(true);
  const t = document.querySelector(`[data-draft="${CSS.escape(id)}"]`); if (t) t.setSelectionRange(start + m.length, start + m.length);
}
// The "@" token the caret is in, after typing: opens, narrows or closes the menu.
function atTrack(t) {
  const id = t.dataset.draft, c = t.selectionStart, m = t.selectionEnd === c && t.value.slice(0, c).match(/(?:^|\s)@([^\s@]*)$/);
  if (m) { UI.at = { id, sel: 0, start: c - m[1].length - 1, end: c, q: m[1] }; findLoad(); return true; }
  if (UI.at.id === id) { UI.at = {}; return true; }
  return false;
}
// Tab or a click fills the command in; Enter also sends it unless it needs an argument. Optional ones are hinted
// "[name]" or "<optional …>" (/clear, /compact).
const needsArg = (c) => !!c.argumentHint && !/^\[|optional/i.test(c.argumentHint);
function pickSlash(id, n, run) {
  const c = slashList(id)[n];
  if (!c) return;
  UI.slash = { id: null, sel: 0, off: null };
  if (run && !needsArg(c)) { UI.drafts[id] = '/' + c.name; return send(id); }
  UI.drafts[id] = `/${c.name} `;
  render(true);
}
// Message history, as in the terminal: Up on the first line of the message box brings back your earlier messages to this
// agent, newest first; Down goes back toward the newest and then to what you were typing. UI.hist: id -> { i, saved }.
const histOf = (id) => { const a = A(id), l = [];
  for (const it of (a && a.items) || []) { const t = it.k === 'user' && it.from === 'you' && (it.shown || it.text || '').trim(); if (t && t !== l[l.length - 1]) l.push(t); }
  return l; };
function histStep(t, up) {
  const id = t.dataset.draft, l = histOf(id), h = UI.hist[id] || { i: 0, saved: UI.drafts[id] || '' }, i = h.i + (up ? 1 : -1);
  if (i > l.length || i < 0 || (!up && !h.i)) return false;
  if (i) { UI.hist[id] = { i, saved: h.saved }; UI.drafts[id] = l[l.length - i]; } else { delete UI.hist[id]; UI.drafts[id] = h.saved; }
  render(true);
  const n = document.querySelector(`[data-draft="${CSS.escape(id)}"]`), at = up ? 0 : n.value.length; n.setSelectionRange(at, at);
  return true;
}
const histHTML = (id) => { const h = UI.hist[id]; if (!h) return ''; const n = histOf(id).length;
  return `<div class="hist faint">History ${n - h.i + 1}/${n} · ↑ older · ↓ newer</div>`; };
function colHTML(id) {
  const a = A(id), b = a.kind === 'builtin', f = famOf(a), kids = kidsOf(a.id).map((k) => nb(k.id, 'c')).join('');
  const hint = !running(a) ? 'Not running: Enter resumes its saved session' : a.status === 'working' ? 'Busy: your message waits for the end of its turn · Esc stops the turn' : 'Enter to send · Shift+Enter for a new line';
  const foot = b ? '' : `<div class="fcomp" data-comp="${a.id}">${tplComposerHTML(a.id)}${thumbsHTML(a.id)}${histHTML(a.id)}<div class="fpr"><span class="pr" aria-hidden="true">❯</span><textarea rows="1" data-draft="${a.id}" aria-label="Message ${esc(a.id)}" placeholder="Message ${esc(a.id)}…">${esc(UI.drafts[a.id] || '')}</textarea></div>${slashHTML(a.id)}${atHTML(a.id)}<div class="row">${attachBtn(a.id)}${tplBtn(a.id)}<span class="faint" style="font-size:11px">${hint}</span></div></div>`;
  const label = `${esc(b ? nameOf(a) + ' · read-only' : a.id + ' · ' + a.model)}${a.status === 'stopped' ? ' · Stopped' : ''}`, open = !!UI.use[a.id];
  const name = a.usage ? `<button class="ghost cname ell" data-act="use" data-id="${a.id}" aria-expanded="${open}" title="${open ? 'Hide' : 'Show'} usage">${label}</button>` : `<span class="muted ell cname">${label}</span>`;
  return `<section class="panel chcol${f ? ` fam fam${f}` : ''}" data-col="${a.id}" aria-label="Chat: ${esc(a.title)}"><header><span class="bgrip" draggable="true" data-cgrip="${a.id}" title="Drag to move this chat" aria-hidden="true">⠿</span>${nb(a.id)}${f ? '<span class="fdot" aria-hidden="true"></span>' : ''}${I(b ? 'bot' : a.kind === 'fork' ? 'branch' : 'terminal')}<h2 class="ell" style="min-width:0"><button class="ctitle" data-act="rename" data-id="${a.id}" title="${esc(a.title)}
Click to rename">${a.kind !== 'top' ? '↳ ' : ''}${esc(a.title)}</button></h2>${kids}${fst(a)}${name}${boxActs(a, 'ghost')}<button class="ghost" data-act="close" data-id="${a.id}" aria-label="Close this chat">×</button></header>${a.usage && open ? `<div class="cuse" title="${esc(a.cmd || '')}">${esc(usageText(a))}</div>` : ''}
    <div class="fconv" data-conv="${a.id}">${convHTML(a)}</div>${foot}${subsHTML(a)}</section>`;
}
// Its running sub-agents under the composer, as Claude Code's footer lists them: "● main" (this agent), then per sub-agent
// "○ type  task" with the time since start and tokens so far on the right. A click opens its chat.
const since = (t) => { const s = Math.max(0, Math.floor((Date.now() - t) / 1000)); return s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${Math.floor(s / 3600)}h ${Math.floor(s / 60) % 60}m`; };
const fmtTok = (n) => n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
function subsHTML(a) {
  const l = kidsOf(a.id).filter((k) => k.status === 'working');
  if (!l.length) return '';
  return `<div class="fsubs" role="group" aria-label="${l.length} running sub-agent${l.length === 1 ? '' : 's'}"><div class="fmain">● main</div>${l.map((k) => `<button class="fsub" data-act="open" data-id="${esc(k.id)}" title="${esc(k.activity || k.title)} · open ${esc(nameOf(k))}'s chat"><span aria-hidden="true">○</span><span class="ft">${esc(k.kind === 'fork' ? 'fork' : k.subtype || 'sub-agent')}</span><span class="fd ell">${esc(k.title)}</span><span class="fr"><span data-since="${k.created}">${since(k.created)}</span>${k.usage && k.usage.total_tokens ? ` · ↓ ${fmtTok(k.usage.total_tokens)} tokens` : ''}</span></button>`).join('')}</div>`;
}
// Elapsed times tick without a re-render.
setInterval(() => document.querySelectorAll('[data-since]').forEach((e) => (e.textContent = since(+e.dataset.since))), 1000);
// "New agent" opens this empty chat first; its first message is the task that starts the agent. It lives only in the page.
function newColHTML() {
  return `<section class="panel chcol" data-col="new" aria-label="Chat: new agent"><header>${I('terminal')}<h2 class="ell" style="min-width:0">New agent</h2><span class="muted ell" style="font-size:12px">Not started</span><span style="flex:1"></span><button class="ghost" data-act="close" data-id="new" aria-label="Close this chat without starting an agent">×</button></header>
    <div class="fconv" data-conv="new"><div class="fsys">Your first message is the task. Sending it starts its own <span class="mono">claude</span> process and session in this repo, with its own lane; it can message other agents by name.</div></div>
    <div class="fcomp" data-comp="new">${tplComposerHTML('new')}${thumbsHTML('new')}<div class="fpr"><span class="pr" aria-hidden="true">❯</span><textarea rows="1" data-draft="new" aria-label="Task for the new agent" placeholder="What should this agent do?">${esc(UI.drafts.new || '')}</textarea></div>${atHTML('new')}<div class="row">${attachBtn('new')}${tplBtn('new')}<label class="row faint" style="font-size:11px">Model<select data-newmodel aria-label="Model for the new agent">${S.models.map((m) => `<option ${m === UI.newChat.model ? 'selected' : ''}>${m}</option>`).join('')}</select></label>${UI.newChat.err ? `<span class="err" style="font-size:11px">${esc(UI.newChat.err)}</span>` : ''}<span class="faint" style="font-size:11px">Enter starts the agent</span></div></div></section>`;
}
function chatsHTML() {
  const open = curChats().filter((id) => inWf(A(id))); // ids from storage may not have arrived yet
  $('#chatn').textContent = open.length ? `${open.length} open · up to 3` : '';
  $('#charr').hidden = open.length < 2;
  if (!open.length && !UI.newChat) return '<div class="empty">Click a box in the discussion flow to open its chat here.</div>';
  shown = open;
  const cols = open.map((id) => colHTML(id));
  if (UI.newChat) cols.unshift(newColHTML());
  return `<div class="chcols" style="--n:${UI.cols || cols.length}">${cols.join('')}</div><div class="chgrip" role="separator" aria-orientation="horizontal" aria-label="Chat height" aria-valuenow="${UI.chatH}" tabindex="0" title="Drag to change chat height; double-click to reset"></div>`;
}
// Every chat column shares one height, kept across reloads. The variable sits on #chats so re-renders keep it.
function setChatH(h, save) {
  UI.chatH = Math.round(Math.min(Math.max(h, 200), Math.max(200, innerHeight - 40)));
  $('#chats').style.setProperty('--chat-h', UI.chatH + 'px');
  const g = $('#chats .chgrip'); if (g) g.setAttribute('aria-valuenow', UI.chatH);
  if (save) store.set('lookout.chatH', UI.chatH);
}
// first: put a newly opened chat in the first column, where the new-agent chat it replaces sat.
function openChat(id, first) {
  const l = curChats().filter((x) => inWf(A(x)));
  if (!l.includes(id)) { if (l.length >= 3) l.pop(); first ? l.unshift(id) : l.push(id); }
  setChats(l);
  render(true);
  requestAnimationFrame(() => { const c = document.querySelector(`[data-col="${CSS.escape(id)}"]`); if (c) { c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); flash(c); } });
}
function flash(el) { el.classList.remove('fflash'); void el.offsetWidth; el.classList.add('fflash'); }
function jump(id) {
  const el = document.querySelector(`#flow [data-box="${CSS.escape(id)}"]`);
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' }); flash(el);
}

/* ---------- docs, visual, decisions and outcomes: one block each; Docs and Visual list files agents wrote (real), the rest are mocks ---------- */
const MDEC = [['D1', 'Use PKCE with S256 for every provider', 'Q1 · agent-1'], ['D2', 'Keep login state in a server-side store, not a cookie', 'Q2 · agent-1'],
  ['D3', 'Keep password login next to OAuth', 'Q3 · you'], ['D4', 'Link accounts by verified email only', 'Q4 · agent-1.1']];
const MOUT = [['O1', 'Sign in with Google and GitHub', 'D1'], ['O2', 'A stolen cookie alone cannot finish a login', 'D2'], ['O3', 'Existing password users keep their login', 'D3'], ['O4', 'One account per person across providers', 'D4']];
const mockNote = (t) => `<div class="row" style="margin-bottom:8px"><span class="mtag">Mock</span><span class="faint" style="font-size:11px">${t}</span></div>`;
const ago = (t) => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(t).toLocaleDateString(); };
// Docs (Markdown) and Visual (companion pages) are the same kind of list: block id -> [all files, show-archived key, its act, noun, empty text, sort key].
// Only files this workflow's agents wrote; one with no known writer (written outside Lookout) shows nowhere.
const FILES = {
  docs: [() => S.docs, 'showDArch', 'showdarch', 'doc', 'When an agent started on this view writes or edits a Markdown doc, such as research notes, a spec or a plan, it lands here, along with docs pinned on other views. Each one opens in a floating panel.', 'dSort'],
  vis: [() => S.visuals, 'showVArch', 'showvarch', 'visual', 'When an agent started on this view explains something with the brainstorming visual companion, the page lands here, along with visuals pinned on other views. Each one opens in a floating panel.', 'vSort'],
};
// A file belongs to the view its main agent was started on (agent.phase, Brainstorm when unset); a view lists its own files plus
// the ones pinned on any view (lookout.pins, page-only like archiving).
const viewOf = (v) => rootOf(A(v.agent)).phase || 0;
const wfFiles = (blk) => FILES[blk][0]().filter((v) => inWf(A(v.agent)) && (viewOf(v) === curPhase() || UI.pins[v.id])).sort((a, b) => b.t - a.t);
// "By agent" groups files under the main agent of whoever wrote them (sub-agents and forks count as theirs). A group's time is the latest
// of its files and of any message or tool call (not notes like "Stopped with the server") by that agent, its sub-agents, or agents connected
// to them by send_to; groups go most recent first, so new activity anywhere in the family moves its whole group to the top.
const lastAt = (a) => { for (let i = (a.items || []).length - 1; i >= 0; i--) { const it = a.items[i]; if (it && it.at && it.k !== 'note') return it.at; } return a.created || 0; };
function famAt(root) {
  const fam = new Set(Object.values(S.agents).filter((a) => rootOf(a) === root).map((a) => a.id));
  for (const l of S.links) { if (fam.has(l.from)) fam.add(l.to); else if (fam.has(l.to)) fam.add(l.from); }
  return Math.max(...[...fam].map((id) => A(id) ? lastAt(A(id)) : 0));
}
function fileGroups(vs) {
  const g = new Map();
  for (const v of vs) { const r = rootOf(A(v.agent)); if (!g.has(r)) g.set(r, { r, vs: [], t: 0 }); const x = g.get(r); x.vs.push(v); x.t = Math.max(x.t, v.t); }
  for (const x of g.values()) x.t = Math.max(x.t, famAt(x.r));
  return [...g.values()].sort((a, b) => b.t - a.t);
}
const sortHTML = (k, what = 'files', newest = 'Newest first by modified time') => `<span class="seg" role="group" aria-label="Sort">${[[0, 'Newest', newest], [1, 'By agent', `Grouped by main agent; the group with the latest activity (its ${what}, the agent, its sub-agents or connected agents) goes first`]].map(([n, t, tip]) => `<button data-act="seg" data-k="${k}" data-n="${n}" aria-pressed="${UI[k] === n}" title="${tip}">${t}</button>`).join('')}</span>`;
// Archiving one is cosmetic and page-only, like archiving a flow box; Docs and Visual share lookout.varch (ids are unique per file).
// The header of a By agent group: its main agent, a click opens its chat.
const grpHTML = (r) => `<div class="fgrp">${I('bot')}<button class="flk" data-act="open" data-id="${esc(r.id)}" title="Open ${esc(nameOf(r))}'s chat">${esc(nameOf(r))}</button><span class="ell faint" style="flex:1">${esc(r.title)}</span></div>`;
const filesArchN = (blk) => wfFiles(blk).filter((v) => UI.varch[v.id]).length;
function filesHTML(blk) {
  const [, show, act, noun, empty, sort] = FILES[blk], all = wfFiles(blk), vs = all.filter((v) => UI[show] || !UI.varch[v.id]);
  if (!all.length) return `<div class="empty">${empty}</div>`;
  if (!vs.length) return `<div class="empty">Every ${noun} here is archived. <button data-act="${act}">Show archived</button></div>`;
  const row = (v) => `<div class="vrow${UI.varch[v.id] ? ' arch' : ''}" draggable="true" data-ref="${esc(v.file)}"><div class="row"><b class="ell" style="flex:1">${esc(v.title)}</b><button data-act="vopen" data-id="${v.id}">Open</button><button data-act="vblock" data-id="${v.id}" title="Show it in the layout as a block of its own, until you close it">Add as block</button>${favBtn(v.id, blk === 'docs' ? 'doc' : 'vis', v.title)}<button class="pin" data-act="pin" data-id="${v.id}" aria-pressed="${!!UI.pins[v.id]}" aria-label="${UI.pins[v.id] ? 'Unpin' : 'Pin'}" title="${UI.pins[v.id] ? 'Unpin: show it only on the view it was made on' : 'Pin: also show it on the other views'}">${I('pin')}<span class="bl">${UI.pins[v.id] ? 'Pinned' : 'Pin'}</span></button>${blk === 'vis' ? `<button class="ghost" data-act="tplsave" data-id="${v.id}" title="Save as a visual template, to build later visuals from" aria-label="Save as template">${I('tpl')}</button>` : ''}${archBtnHTML('varch', v.id, !!UI.varch[v.id], `Archive: hide this ${noun}`)}<button class="ghost" data-act="vwin" data-id="${v.id}" title="Open in its own window" aria-label="Open in its own window">${I('ext')}</button></div>
    <div class="row faint" style="font-size:11px"><span class="mono ell" style="flex:1" title="${esc(v.root + '/' + v.path)}">${esc(v.path.split('/').pop())}</span>${viewOf(v) !== curPhase() ? `<span>Pinned from ${PH[viewOf(v)].n}</span>` : ''}<span title="${esc(new Date(v.t).toLocaleString())}">${ago(v.t)}</span></div>${visBy(v)}</div>`;
  if (!UI[sort]) return `<div class="slist">${vs.map(row).join('')}</div>`;
  return `<div class="slist">${fileGroups(vs).map(({ r, vs }) => `${grpHTML(r)}${vs.map(row).join('')}`).join('')}</div>`;
}
// The agent that wrote it, from its Write or Edit; a click opens its chat.
function visBy(v) {
  const a = A(v.agent);
  return `<div class="row faint" style="font-size:11px">by <button class="flk" data-act="open" data-id="${esc(a.id)}" title="Open ${esc(nameOf(a))}'s chat">${esc(nameOf(a))}</button><span class="ell" style="flex:1">${esc(a.title)}</span></div>`;
}
// Repos: the git checkouts this workflow's agents work in (any view), linked worktrees included, from the folders their tool calls
// and processes point at (the server sends one row per checkout and agent). Rows of the same checkout merge, listing every agent.
function mergeRepos(rs) {
  const m = new Map();
  for (const r of rs) { const x = m.get(r.id); if (!x) m.set(r.id, { ...r, agents: [r.agent] }); else { x.t = Math.max(x.t, r.t); if (!x.agents.includes(r.agent)) x.agents.push(r.agent); } }
  return [...m.values()].sort((a, b) => b.t - a.t);
}
const base = (f) => f.split('/').pop();
// Rows of this workflow's agents, minus archived ones: an agent archived itself or under an archived parent (archiving hides sub-agents too).
const archUp = (a) => { for (; a; a = A(a.parent)) if (isArch(a)) return true; return false; };
const repoRows = () => S.repos.filter((r) => inWf(A(r.agent)) && !archUp(A(r.agent)));
// A worktree against its main checkout's current commit: commits it has that the main checkout lacks mean the main one is out of date.
const s_ = (n) => n === 1 ? '' : 's';
function divHTML(r) {
  const d = r.div;
  if (!d) return '';
  if (!d.ahead && !d.behind) return `<span class="mtag ok" title="Same commit as ${esc(d.base)} in ${esc(base(r.main))}">Same as ${esc(d.base)}</span>`;
  return (d.ahead ? `<span class="mtag" title="${esc(base(r.main))} (${esc(d.base)}) lacks ${d.ahead} commit${s_(d.ahead)} from this worktree">${d.ahead} ahead of ${esc(d.base)}</span>` : '')
    + (d.behind ? `<span class="mtag ok" title="This worktree lacks ${d.behind} commit${s_(d.behind)} from ${esc(d.base)}">${d.behind} behind ${esc(d.base)}</span>` : '');
}
// On a main checkout: the listed worktrees of it that have commits it lacks.
function staleHTML(r) {
  if (r.wt) return '';
  const ws = gRepos().filter((w) => w.wt && w.main === r.top && w.div && w.div.ahead);
  return ws.length ? `<div class="row" style="font-size:11px;flex-wrap:wrap;gap:4px"><span class="mtag">Out of date</span>${ws.map((w) => `<span class="faint" title="${esc(w.top)}">${w.div.ahead} commit${s_(w.div.ahead)} in ${esc(w.branch)} (${esc(base(w.top))})</span>`).join('<span class="faint">·</span>')}</div>` : '';
}
// Repos: the folders this workflow was given (wfDirs).
// A workflow's folders, as the server's wfFolders: its own, else (none given) the lookout repo.
const foldersOf = (w) => (w && w.dirs && w.dirs.length ? w.dirs : [S.repo].filter(Boolean));
const wfDirs = () => foldersOf(curWf());
const wdirsHTML = () => `<div class="slist">${wfDirs().map((d) => `<div class="vrow"><div class="row">${I('folder')}<b class="ell" style="flex:1">${esc(base(d))}</b>${d === S.repo ? '<span class="faint" style="font-size:11px">This repo</span>' : ''}</div><div class="mono faint ell" style="font-size:11px" title="${esc(d)}">${esc(d.replace(/^\/Users\/[^/]+/, '~'))}</div></div>`).join('')}</div>`;
// Tasks: each workflow folder's .vscode/tasks.json, in VS Code's format, so VS Code runs the same tasks. Read again when the workflow
// or its folders change, and by ↻; runs and their output come from the server (runs, {t:'run'}, {t:'runout'}). Open outputs are page-only.
const TK = { key: null, roots: [], err: '', open: {}, edit: false };
async function tasksLoad() {
  TK.key = `${UI.wf}\n${wfDirs().join('\n')}`;
  try { TK.roots = (await gget(`/api/tasks?wf=${encodeURIComponent(UI.wf)}`)).roots; TK.err = ''; } catch (e) { TK.roots = []; TK.err = e.message; }
  render();
}
const ansi = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07/g, '');
const TST = { running: ['run', 'Running'], done: ['ok', 'Done'], failed: ['bad', 'Failed'], stopped: ['todo', 'Stopped'] };
function taskHTML(root, t) {
  const id = `${root}\n${t.label}`, r = S.runs[id], on = r && r.status === 'running', [c, n] = r ? TST[r.status] : [], open = r && TK.open[id];
  const what = t.cmd || (t.deps.length ? `Runs ${t.deps.join(', ')}` : '');
  return `<div class="vrow trow" data-root="${esc(root)}" data-ti="${t.i}"><div class="row">${TK.edit ? `<span class="tgrip" draggable="true" title="Drag to move this task" aria-hidden="true">⠿</span>` : I('terminal')}<b class="ell" style="flex:1" title="${esc(t.label)}">${esc(t.label)}</b>${t.group ? `<span class="mtag ok" title="${t.def ? 'The default ' + esc(t.group) + ' task' : 'In the ' + esc(t.group) + ' group'}">${esc(t.group)}</span>` : ''}${r ? `<span class="st ${c}" title="${r.t1 ? `Ended ${esc(new Date(r.t1).toLocaleString())}` : `Started ${esc(new Date(r.t0).toLocaleString())}`}">${n}${r.status === 'failed' && r.code != null ? ` (exit ${r.code})` : ''}</span>` : ''}${TK.edit ? taskEditHTML(root, t) : t.why ? '' : `<button data-act="${on ? 'tstop' : 'trun'}" data-root="${esc(root)}" data-label="${esc(t.label)}" title="${on ? 'Stop this task and what it started' : `Run this task in ${esc(base(root))}${t.deps.length ? ', after what it depends on' : ''}`}">${on ? 'Stop' : r ? 'Run again' : 'Run'}</button>`}</div>
    ${what ? `<div class="mono faint ell" style="font-size:11px" title="${esc(what)}${t.cwd !== root ? `\nin ${esc(t.cwd)}` : ''}">${esc(what)}</div>` : ''}${t.detail ? `<div class="faint" style="font-size:11px">${esc(t.detail)}</div>` : ''}${t.why ? `<div class="faint" style="font-size:11px">${esc(t.why)}</div>` : ''}
    ${r ? `<div class="row faint" style="font-size:11px"><button class="flk" data-act="tout" data-id="${esc(id)}" aria-expanded="${!!open}">${open ? 'Hide output' : 'Show output'}</button><span style="flex:1"></span><span>${ago(r.t1 || r.t0)}</span></div>${open ? `<pre class="mono tout" data-conv="task:${esc(id)}">${esc(ansi(r.out)) || '<span class="faint">No output yet</span>'}</pre>` : ''}` : ''}</div>`;
}
// In edit mode every folder of the workflow shows, so a task can be added to one without a tasks.json yet.
function tasksHTML() {
  if (TK.err) return `<div class="empty">${esc(TK.err)}</div>`;
  const rs = TK.edit ? wfDirs().map((root) => TK.roots.find((g) => g.root === root) || { root, tasks: [], none: true }) : TK.roots;
  if (!rs.length) return `<div class="empty">Add .vscode/tasks.json to a folder of this workflow, in VS Code's format, and its tasks show here to run. Edit adds tasks from here.</div>`;
  const many = rs.length > 1 || rs[0].root !== S.repo;
  const head = (g) => `<div class="fgrp">${I('folder')}<b class="ell" style="flex:1" title="${esc(g.root)}">${esc(base(g.root))}</b>${TK.edit && !g.none ? `<button class="ghost" data-act="vopen" data-id="${esc(`fx:${g.root}\n.vscode/tasks.json`)}" title="Show this folder's .vscode/tasks.json">Open file</button>` : ''}${TK.edit ? `<button class="ghost" data-act="tadd" data-root="${esc(g.root)}" title="Add a task to ${esc(base(g.root))}'s .vscode/tasks.json${g.none ? ', creating it' : ''}">+ Add task</button>` : ''}</div>`;
  const none = (g) => g.tasks.length || g.err ? '' : `<div class="faint" style="font-size:12px">${g.none ? 'No .vscode/tasks.json yet' : 'No tasks in .vscode/tasks.json'}</div>`;
  return `<div class="slist">${rs.map((g) => `${many || TK.edit ? head(g) : ''}${g.err ? `<div class="empty">${esc(g.err)}</div>` : ''}${none(g)}${g.tasks.map((t) => taskHTML(g.root, t)).join('')}`).join('')}</div>`;
}
const taskOf = (root, i) => ((TK.roots.find((g) => g.root === root) || {}).tasks || []).find((t) => t.i === +i);
// Edit mode's controls on a task: up and down (to the place of the task above or below it), and its dialog.
function taskEditHTML(root, t) {
  const ts = TK.roots.find((g) => g.root === root).tasks, k = ts.indexOf(t);
  const mv = (d, n, ic) => `<button class="ghost" data-act="tmove" data-root="${esc(root)}" data-ti="${t.i}" data-to="${ts[k + d] ? ts[k + d].i : ''}" ${ts[k + d] ? '' : 'disabled'} aria-label="${n}" title="${n}">${ic}</button>`;
  return `${mv(-1, 'Move up', '↑')}${mv(1, 'Move down', '↓')}<button data-act="tedit" data-root="${esc(root)}" data-ti="${t.i}" title="Change or delete this task">Edit</button>`;
}
// Saves one change to a folder's tasks.json and shows the list the server read back.
async function taskSave(root, b) {
  const r = await post('/api/tasks/save', { wf: UI.wf, root, ...b });
  TK.roots = r.roots; render();
}
const TGRP = [['', 'None'], ['build', 'Build'], ['test', 'Test']];
const argsOf = (t) => (t.args || []).map((a) => (a && typeof a === 'object' ? a.value : a)).join('\n');
function taskDlgHTML(d) {
  const t = d.raw, grp = typeof t.group === 'object' && t.group ? t.group.kind : t.group || '', type = t.type || (t.command ? 'process' : 'shell');
  const inp = (f, n, v, ph = '', mono = false) => `<label>${n}<input class="tin${mono ? ' mono' : ''}" data-f="${f}" value="${esc(v ?? '')}" placeholder="${esc(ph)}"></label>`;
  const chk = (f, n, on, tip) => `<label class="chk" title="${esc(tip)}"><input type="checkbox" data-c="${f}" ${on ? 'checked' : ''}>${n}</label>`;
  const err = d.err ? `<div class="err">${esc(d.err)}</div>` : '';
  if (d.del) return `<h2>Delete ${esc(d.label)}?</h2><p>Takes it out of ${esc(base(d.root))}/.vscode/tasks.json.</p>${err}<div class="acts"><button data-act="tdelno">Keep it</button><button class="pri danger" data-act="tdelok">Delete task</button></div>`;
  return `<h2>${d.i == null ? `New task in ${esc(base(d.root))}` : `Edit ${esc(d.label)}`}</h2><p>Saved to ${esc(base(d.root))}/.vscode/tasks.json in VS Code's format; settings not shown here are kept.${d.plat ? ' It has settings for this system (osx, linux or windows) that override these.' : ''}</p>
    ${inp('label', 'Name', t.label, 'For example: Run tests')}
    <label>Type<select data-f="type">${[['shell', 'Shell: the command runs in your shell'], ['process', 'Process: runs the program directly'], ['npm', 'npm: runs a package.json script']].map(([v, n]) => `<option value="${v}" ${v === type ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${inp('cmd', "Command, or for npm the script's name", type === 'npm' ? t.script : t.command, 'For example: npm test', true)}
    <label>Arguments, one per line<textarea class="mono" rows="2" data-f="args">${esc(argsOf(t))}</textarea></label>
    ${inp('deps', "Runs first: other tasks' names, comma separated", [].concat(t.dependsOn || []).join(', '))}
    ${chk('seq', 'Run those one at a time, in order', t.dependsOrder === 'sequence', 'Otherwise they run together')}
    ${inp('cwd', 'Run in', (t.options || {}).cwd, '${workspaceFolder}', true)}
    ${inp('detail', 'Description', t.detail)}
    <div class="row" style="gap:12px;align-items:flex-end"><label>Group<select data-f="group">${TGRP.map(([v, n]) => `<option value="${v}" ${v === grp ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${chk('def', 'Default in its group', !!(t.group && t.group.isDefault), 'VS Code runs it for Run Build Task or Run Test Task')}</div>
    ${chk('bg', 'Keeps running (a server or watcher)', !!t.isBackground, 'Tasks that depend on it start without waiting for it to end')}
    ${err}<div class="acts">${d.i == null ? '' : '<button class="danger" data-act="tdel" style="margin-right:auto">Delete task</button>'}<button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">${d.i == null ? 'Add task' : 'Save task'}</button></div>`;
}
// The dialog's fields onto the task as it is in the file: what the dialog doesn't show stays; a field left empty is taken out.
function taskFromDlg(d) {
  const f = {}, c = {};
  document.querySelectorAll('#dlg [data-f]').forEach((x) => (f[x.dataset.f] = x.value.trim()));
  document.querySelectorAll('#dlg [data-c]').forEach((x) => (c[x.dataset.c] = x.checked));
  const t = JSON.parse(JSON.stringify(d.raw)), set = (k, v) => { if (v === '' || v == null || v === false || (Array.isArray(v) && !v.length)) delete t[k]; else t[k] = v; };
  set('label', f.label); t.type = f.type;
  if (f.type === 'npm') { set('script', f.cmd); delete t.command; delete t.args; }
  else { set('command', f.cmd); delete t.script; if (f.args !== argsOf(d.raw)) set('args', f.args.split('\n').map((a) => a.trim()).filter(Boolean)); }
  const deps = f.deps.split(',').map((x) => x.trim()).filter(Boolean);
  set('dependsOn', deps.length === 1 ? deps[0] : deps); set('dependsOrder', deps.length > 1 && c.seq ? 'sequence' : '');
  t.options = { ...t.options }; if (f.cwd) t.options.cwd = f.cwd; else delete t.options.cwd; if (!Object.keys(t.options).length) delete t.options;
  set('detail', f.detail);
  set('group', f.group && (c.def ? { kind: f.group, isDefault: true } : f.group));
  set('isBackground', c.bg);
  return t;
}
function reposHTML() {
  const rs = repoRows();
  if (!rs.length) return `<div class="empty">The git repositories and worktrees this workflow's agents read, write or run commands in land here, newest first.</div>`;
  const row = (r) => `<div class="vrow"><div class="row">${I(r.wt ? 'branch' : 'folder')}<b class="ell" style="flex:1">${esc(base(r.top))}</b><span class="mono faint ell" style="font-size:11px;max-width:45%" title="Branch">${esc(r.branch)}</span><button data-act="graph" data-id="${r.id}" title="Show this repo's commits in the Git graph block">Graph</button></div>
    <div class="row faint" style="font-size:11px"><span class="mono ell" style="flex:1" title="${esc(r.top)}">${esc(r.top.replace(/^\/Users\/[^/]+/, '~'))}</span><span title="${esc(new Date(r.t).toLocaleString())}">${ago(r.t)}</span></div>
    ${r.wt ? `<div class="row faint" style="font-size:11px;flex-wrap:wrap"><span class="ell" title="${esc(r.main)}">Worktree of ${esc(base(r.main))}</span>${divHTML(r)}</div>` : ''}${staleHTML(r)}
    <div class="row faint" style="font-size:11px;flex-wrap:wrap;gap:4px">by ${r.agents.map((id) => A(id)).filter(Boolean).map((a) => `<button class="flk" data-act="open" data-id="${esc(a.id)}" title="Open ${esc(nameOf(a))}'s chat">${esc(nameOf(a))}</button>`).join('')}</div></div>`;
  if (!UI.rSort) return `<div class="slist">${mergeRepos(rs).map(row).join('')}</div>`;
  return `<div class="slist">${fileGroups(rs).map(({ r, vs }) => `${grpHTML(r)}${mergeRepos(vs).map(row).join('')}`).join('')}</div>`;
}
// Changed files: the uncommitted changes (git status) of this workflow's checkouts (the Where agents work rows), one row per file with
// every agent of the workflow that changed it with Write, Edit or MultiEdit; a file none of them did (Bash, someone else) shows with
// no agent. Grouped (lookout.cSort) by checkout, by agent (a row per file and agent) or by folder (a checkout's directory), newest
// group first. A click on a group's header folds it (lookout.cColl, per grouping); Collapse all folds every group of the grouping.
const chgRows = () => {
  const ids = new Set(repoRows().map((r) => r.id)), ok = (id) => id && inWf(A(id)) && !archUp(A(id));
  return S.changes.filter((c) => c.repo && ids.has(c.repo.id)).map((c) => ok(c.agent) ? c : { ...c, agent: null, n: 0 });
};
const chgDir = (c) => { const i = c.path.lastIndexOf('/'); return i < 0 ? '' : c.path.slice(0, i); };
const CHG_ST = { M: ['Modified', 'var(--warn)'], U: ['Untracked: new, not in git yet', 'var(--ok)'], A: ['Added', 'var(--ok)'], D: ['Deleted', 'var(--bad)'], R: ['Renamed', 'var(--warn)'], C: ['Copied', 'var(--ok)'], T: ['Type changed', 'var(--warn)'] };
const CHG = { keys: [] }; // the current grouping's group keys, for Collapse all
const chgAllColl = () => CHG.keys.length > 0 && CHG.keys.every((k) => UI.cColl[k]);
function chgHTML() {
  const rs = chgRows(), by = UI.cSort;
  if (!rs.length) return `<div class="empty">Uncommitted changes in the repositories this workflow's agents work in land here, with the agent that made each one, newest first.</div>`;
  const g = new Map();
  for (const c of rs) {
    const gk = by === 1 ? c.agent || '' : `${c.repo.top}\n${by === 2 ? chgDir(c) : ''}`;
    if (!g.has(gk)) g.set(gk, { k: gk, repo: c.repo, agent: c.agent, dir: chgDir(c), t: 0, files: new Map() });
    const x = g.get(gk), f = x.files.get(c.file);
    x.t = Math.max(x.t, c.t);
    if (!f) x.files.set(c.file, { ...c, agents: c.agent ? [c.agent] : [] }); else { f.n += c.n; f.t = Math.max(f.t, c.t); if (c.agent && !f.agents.includes(c.agent)) f.agents.push(c.agent); }
  }
  const nf = (n) => `<span class="faint" style="font-size:11px">${n} file${s_(n)}</span>`;
  const grp = ({ ck }) => { const o = !UI.cColl[ck]; return `<div class="fgrp" data-act="cgrp" data-id="${esc(ck)}"><button class="fxc" data-act="cgrp" data-id="${esc(ck)}" aria-expanded="${o}" aria-label="${o ? 'Collapse' : 'Expand'} this group" title="${o ? 'Collapse' : 'Expand'}">${I('tri')}</button>`; };
  const repoHead = (x, n) => { const { repo, dir } = x; return `${grp(x)}${I(repo.wt ? 'branch' : 'folder')}<b class="ell" style="flex:1" title="${esc(by === 2 && dir ? `${repo.top}/${dir}` : repo.top)}">${esc(base(repo.top)) + (by === 2 && dir ? `<span class="faint"> / ${esc(dir)}</span>` : '')}</b><span class="mono faint ell" style="font-size:11px;max-width:40%" title="Branch">${esc(repo.branch)}</span>${nf(n)}</div>`; };
  const agentHead = (x, n) => { const a = A(x.agent); return `${grp(x)}${I('bot')}<b class="ell" style="flex:1">${a ? `<button class="flk" data-act="open" data-id="${esc(a.id)}" title="Open ${esc(nameOf(a))}'s chat">${esc(nameOf(a))}</button>` : '<span title="Changed outside an agent\'s Write or Edit: through Bash, or by someone else">No agent</span>'}</b>${nf(n)}</div>`; };
  // The path shown: from the group down (by folder only the name; by agent with its repository in front).
  const shown = (f) => by === 2 ? base(f.path) : by === 1 ? `${base(f.repo.top)}/${f.path}` : f.path;
  const stTag = (st) => { const [t, c] = CHG_ST[st] || CHG_ST.M; return `<span class="mono" style="flex:none;width:12px;font-weight:700;font-size:11px;color:${c}" title="${t}">${st}</span>`; };
  const who = (f) => f.agents.length ? `by ${f.agents.map((id) => A(id)).filter(Boolean).map((a) => `<button class="flk" data-act="open" data-id="${esc(a.id)}" title="Open ${esc(nameOf(a))}'s chat">${esc(nameOf(a))}</button>`).join('')}` : '<span title="Changed outside an agent\'s Write or Edit: through Bash, or by someone else">No agent</span>';
  const row = (f) => `<div class="vrow"><div class="row">${stTag(f.st)}<span class="mono ell" style="flex:1;font-size:12px" title="${esc(f.file)}">${esc(shown(f))}</span><button data-act="vopen" data-id="${esc(`df:${f.repo.id}\n${f.path}`)}" title="Show what changed in this file, side by side">Diff</button>${!f.gone && f.root ? `<button data-act="vopen" data-id="${esc(`fx:${f.root}\n${f.rpath}`)}" title="Show this file">Open</button>` : ''}</div>
    <div class="row faint" style="font-size:11px;flex-wrap:wrap;gap:4px">${by === 1 ? `<span class="mono ell" title="Branch">${esc(f.repo.branch)}</span>` : who(f)}<span style="flex:1"></span>${f.t ? `<span title="${esc(new Date(f.t).toLocaleString())}">${f.n ? `${f.n} change${s_(f.n)} · ` : ''}${ago(f.t)}</span>` : ''}</div></div>`;
  const gs = [...g.values()].sort((a, b) => by === 1 && !a.agent !== !b.agent ? !a.agent - !b.agent : b.t - a.t);
  CHG.keys = gs.map((x) => (x.ck = `${by}\n${x.k}`));
  return `<div class="slist">${gs.map((x) => { const fs = [...x.files.values()].sort((a, b) => b.t - a.t); return (by === 1 ? agentHead : repoHead)(x, fs.length) + (UI.cColl[x.ck] ? '' : fs.map(row).join('')); }).join('')}</div>`;
}
const chgSortHTML = () => `<span class="row" style="gap:4px">${CHG.keys.length ? `<button class="ghost" data-act="call" title="${chgAllColl() ? 'Expand every group' : 'Collapse every group'}">${chgAllColl() ? 'Expand all' : 'Collapse all'}</button>` : ''}<span class="seg" role="group" aria-label="Group">${[[0, 'By repo', 'Grouped by git repository or worktree'], [1, 'By agent', 'Grouped by the agent that changed them'], [2, 'By folder', 'Grouped by the folder they are in, within each repository']].map(([n, t, tip]) => `<button data-act="seg" data-k="cSort" data-n="${n}" aria-pressed="${UI.cSort === n}" title="${tip}">${t}</button>`).join('')}</span></span>`;
const chgN = () => new Set(chgRows().map((c) => c.file)).size;
// Git graph: the commit graph of one repo, as in VS Code's and JetBrains' Git log: one row per commit, newest first, every branch,
// lanes drawn on the left. A click on a commit shows its message and changed files; a click on a file shows its diff.
// Painted on its own (graphPaint), only when its data or selection changes, so the rest of the page re-rendering keeps its scroll.
// The block can be duplicated ("graph~<id>"), each copy showing its own repo; GS holds each one's state by block id.
const GS = {}, isGraph = (k) => k === 'graph' || k.startsWith('graph~');
const gKey = (k) => k === 'graph' ? 'lookout.gRepo' : `lookout.gRepo.${k}`;
const gst = (k) => GS[k] || (GS[k] = { repo: store.get(gKey(k), ''), n: 300, data: null, err: '', sel: null, det: {}, diff: {}, opts: '' });
const gBody = (k) => document.getElementById(`b-${k}`);
const gRepos = () => mergeRepos(repoRows());
const gq = (G, o) => new URLSearchParams({ repo: G.repo, ...o }).toString();
// A server started before these routes existed answers 404 with no body.
async function gget(url) {
  const r = await fetch(url), t = await r.text(), j = t ? JSON.parse(t) : {};
  if (r.status === 404 && !t) throw new Error('this server is older than the page; restart node poc/server.js');
  if (!r.ok) throw new Error(j.error || r.statusText || `HTTP ${r.status}`);
  return j;
}
// Reloaded whenever an agent works in a repo; an opened commit and its diffs stay open (commits don't change, the uncommitted ones do).
async function graphLoad(k) {
  if (!k) return void Object.keys(GS).forEach((x) => graphLoad(x));
  const G = gst(k), rs = gRepos();
  if (!rs.some((r) => r.id === G.repo)) G.repo = rs.length ? rs[0].id : '';
  const repo = G.repo;
  if (!repo) { G.data = null; G.err = ''; return graphPaint(k); }
  try { const d = await gget(`/api/git/log?${gq(G, { n: G.n })}`); if (repo !== G.repo) return; G.data = d; G.err = ''; } catch (e) { G.data = null; G.err = e.message; }
  delete G.det.WORK; for (const x of Object.keys(G.diff)) if (x.startsWith('WORK:')) delete G.diff[x];
  graphPaint(k);
}
// Another repo: nothing of the last one stays.
function graphRepo(k, id) { const G = gst(k); G.repo = id; store.set(gKey(k), id); G.sel = null; G.data = null; G.det = {}; G.diff = {}; G.n = 300; graphPaint(k); graphLoad(k); }
// Lanes: each holds the hash it waits for. A commit takes the lane waiting for it (others waiting for it merge in), its first parent
// carries on in that lane unless a lane already waits for it, and other parents get a free lane. Per row: edges in the top half
// (into the dot or passing through) and the bottom half (from the dot to its parents' lanes).
function gLanes(cs) {
  const L = [], rows = []; let w = 1;
  for (const c of cs) {
    const pre = L.slice();
    let col = L.indexOf(c.h); if (col < 0) { col = L.indexOf(null); if (col < 0) col = L.length; }
    for (let i = 0; i < L.length; i++) if (L[i] === c.h) L[i] = null;
    const outs = c.p.map((p, k) => {
      let j = L.indexOf(p);
      if (j < 0) { j = k === 0 ? col : L.indexOf(null); if (j < 0) j = L.length; L[j] = p; }
      return j;
    });
    while (L.length && L[L.length - 1] == null) L.pop();
    w = Math.max(w, pre.length, L.length, col + 1, ...outs.map((j) => j + 1));
    rows.push({ c, col, pre, outs });
  }
  return { rows, w };
}
const GC = ['--accent', '--fam2', '--fam3', '--fam4', '--sub', '--bad'], gcol = (i) => `var(${GC[i % GC.length]})`;
const GH = 26, GW = 14, gx = (i) => GW / 2 + i * GW;
const gseg = (x1, y1, x2, y2, i) => `<path d="M${x1} ${y1}${x1 === x2 ? `L${x2} ${y2}` : `C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`}" stroke="${gcol(i)}"/>`;
function gSvg({ c, col, pre, outs }, w) {
  let s = '';
  pre.forEach((h, i) => { if (h == null) return; s += h === c.h ? gseg(gx(i), 0, gx(col), GH / 2, i) : gseg(gx(i), 0, gx(i), GH, i); });
  outs.forEach((j) => { s += gseg(gx(col), GH / 2, gx(j), GH, j); });
  const dot = c.h === 'WORK' ? `<circle cx="${gx(col)}" cy="${GH / 2}" r="4" fill="var(--surface)" stroke="${gcol(col)}" stroke-dasharray="2 2"/>`
    : `<circle cx="${gx(col)}" cy="${GH / 2}" r="${c.p.length > 1 ? 3 : 4}" fill="${c.p.length > 1 ? 'var(--surface)' : gcol(col)}" stroke="${gcol(col)}"/>`;
  return `<svg class="gsv" width="${w * GW}" height="${GH}" aria-hidden="true">${s}${dot}</svg>`;
}
// %D refs: "HEAD -> main", "tag: v1", "origin/main", "main"; a remote branch starts with one of the repo's remote names.
function gRefs(refs, remotes) {
  return refs.map((r) => {
    if (r === 'HEAD') return `<span class="gref ghead" title="Detached HEAD">HEAD</span>`;
    if (r.startsWith('HEAD -> ')) return `<span class="gref ghead" title="Current branch (HEAD)">${esc(r.slice(8))}</span>`;
    if (r.startsWith('tag: ')) return `<span class="gref gtag" title="Tag">${esc(r.slice(5))}</span>`;
    const remote = remotes.some((m) => r.startsWith(`${m}/`));
    return `<span class="gref${remote ? ' grem' : ''}" title="${remote ? 'Remote branch' : 'Branch'}">${esc(r)}</span>`;
  }).join('');
}
const gdate = (t) => new Date(t).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
function gDetHTML(G, c) {
  const d = G.det[c.h];
  if (!d) return `<div class="gdet faint">Loading…</div>`;
  if (d.err) return `<div class="gdet" style="color:var(--bad)">${esc(d.err)}</div>`;
  const meta = c.h === 'WORK' ? '' : `<div class="row faint" style="font-size:11px;flex-wrap:wrap"><span class="mono" title="Commit hash">${c.h}</span><span>${esc(c.an)} &lt;${esc(c.ae)}&gt;</span><span>${esc(new Date(c.at).toLocaleString())}</span></div>
    ${c.p.length ? `<div class="row faint" style="font-size:11px;flex-wrap:wrap">${c.p.length > 1 ? 'Parents' : 'Parent'} ${c.p.map((p) => `<button class="flk mono" data-act="gsel" data-id="${p}" title="Go to this commit">${p.slice(0, 7)}</button>`).join(' ')}</div>` : ''}
    ${d.body && d.body !== c.s ? `<pre class="gbody">${esc(d.body)}</pre>` : ''}`;
  const f = d.files.map((x) => { const df = G.diff[`${c.h}:${x.path}`];
    return `<button class="gfile" data-act="gdiff" data-id="${esc(x.path)}" aria-expanded="${!!df}" title="${df ? 'Hide' : 'Show'} the diff of ${esc(x.path)}"><span class="mono ell" style="flex:1;text-align:left">${esc(x.path)}</span>${x.st ? `<span class="mono faint">${esc(x.st)}</span>` : x.a === '-' ? '<span class="faint">binary</span>' : `<span class="mono" style="color:var(--ok)">+${x.a}</span><span class="mono" style="color:var(--bad)">−${x.d}</span>`}</button>${df ? gDiffHTML(df) : ''}`; }).join('');
  return `<div class="gdet">${meta}<div class="faint" style="font-size:11px">${d.files.length} file${d.files.length === 1 ? '' : 's'} changed</div><div class="gfiles">${f}</div></div>`;
}
function gDiffHTML(df) {
  if (df === 1) return `<div class="gdiff faint">Loading…</div>`;
  if (df.err) return `<div class="gdiff" style="color:var(--bad)">${esc(df.err)}</div>`;
  if (!df.text.trim()) return `<div class="gdiff faint">No text diff (new untracked file, binary, or mode change only).</div>`;
  const ls = df.text.replace(/\n$/, '').split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ )/.test(l));
  return `<pre class="gdiff">${ls.map((l) => `<span class="${l[0] === '+' ? 'gadd' : l[0] === '-' ? 'gdel' : l.startsWith('@@') ? 'ghunk' : ''}">${esc(l) || ' '}</span>`).join('')}</pre>`;
}
// The header's picker; the block's label (Arrange's cards) names its repo, so copies can be told apart.
function graphHead(k) {
  const G = gst(k), rs = gRepos(), key = JSON.stringify([G.repo, rs.map((r) => [r.id, r.top, r.branch])]);
  if (key === G.opts) return; G.opts = key;
  const cur = rs.find((r) => r.id === G.repo);
  $(`#live [data-blk="${CSS.escape(k)}"]`).setAttribute('aria-label', cur ? `Git graph: ${base(cur.top)} · ${cur.branch}` : 'Git graph');
  document.getElementById(`sort-${k}`).innerHTML = `<span class="row" style="gap:4px"><select data-grepo="${esc(k)}" aria-label="Repository" title="The repository whose commits are shown">${rs.length ? '' : `<option value="">No repository</option>`}${rs.map((r) => `<option value="${r.id}"${r.id === G.repo ? ' selected' : ''}>${esc(base(r.top))} · ${esc(r.branch)}</option>`).join('')}</select><button class="ghost" data-act="grefresh" title="Read the commits again" aria-label="Refresh the graph">↻</button></span>`;
}
function graphPaint(k) {
  graphHead(k);
  const G = gst(k), el = gBody(k), d = G.data;
  document.getElementById(`cnt-${k}`).textContent = d ? d.commits.length + (d.more ? '+' : '') : '';
  if (G.err) return void (el.innerHTML = `<div class="empty">Couldn't read the commits: ${esc(G.err)}</div>`);
  if (!G.repo) return void (el.innerHTML = `<div class="empty">The commits of the repositories this workflow's agents work in show here.</div>`);
  if (!d) return void (el.innerHTML = `<div class="empty">Loading the commit graph…</div>`);
  if (!d.commits.length) return void (el.innerHTML = `<div class="empty">No commits in ${esc(base(d.top))} yet.</div>`);
  const cs = d.dirty && d.head ? [{ h: 'WORK', p: [d.head], s: `Uncommitted changes (${d.dirty})`, refs: [] }, ...d.commits] : d.commits;
  const { rows, w } = gLanes(cs), top = el.scrollTop;
  el.innerHTML = `<div class="gl" role="list" aria-label="Commits in ${esc(base(d.top))}">${rows.map((r) => { const c = r.c, on = G.sel === c.h;
    return `<div class="grow${on ? ' on' : ''}${c.h === 'WORK' ? ' gwork' : ''}" role="listitem" data-act="gsel" data-id="${c.h}" data-h="${c.h}" aria-expanded="${on}" title="${esc(c.s)}">${gSvg(r, w)}<span class="gmsg ell">${gRefs(c.refs, d.remotes)}${esc(c.s)}</span>${c.h === 'WORK' ? '' : `<span class="gau ell">${esc(c.an)}</span><span class="gdt" title="${esc(new Date(c.at).toLocaleString())}">${gdate(c.at)}</span><span class="gsha mono">${c.h.slice(0, 7)}</span>`}</div>${on ? gDetHTML(G, c) : ''}`; }).join('')}
    ${d.more ? `<div style="padding:8px;text-align:center"><button data-act="gmore">Load ${G.n} more</button></div>` : ''}</div>`;
  el.scrollTop = top;
}
async function graphSel(k, h) {
  const G = gst(k), d = G.data; if (!d) return;
  if (G.sel === h) { G.sel = null; return graphPaint(k); }
  if (h !== 'WORK' && !d.commits.some((c) => c.h === h)) return; // a parent beyond what's loaded
  G.sel = h; graphPaint(k);
  const row = gBody(k).querySelector(`[data-h="${h}"]`); if (row) { row.scrollIntoView({ block: 'nearest' }); }
  if (!G.det[h]) { try { G.det[h] = await gget(`/api/git/commit?${gq(G, { h })}`); } catch (e) { G.det[h] = { err: e.message }; } if (G.sel === h) graphPaint(k); }
}
async function graphDiff(k, path) {
  const G = gst(k), h = G.sel, key = `${h}:${path}`;
  if (G.diff[key]) { delete G.diff[key]; return graphPaint(k); }
  G.diff[key] = 1; graphPaint(k);
  try { G.diff[key] = await gget(`/api/git/diff?${gq(G, { h, path })}`); } catch (e) { G.diff[key] = { err: e.message }; }
  graphPaint(k);
}
// From a Repos row: show that repo's graph in a graph block of this view (one already showing it, else the first), adding the block if there is none.
function graphOpen(id) {
  const gs = UI.lay.filter((p) => isGraph(p.id)).map((p) => p.id);
  const k = gs.find((x) => gst(x).repo === id) || gs[0] || 'graph';
  if (id !== gst(k).repo || !gst(k).data) graphRepo(k, id);
  blkShow(k, 'repos');
}
// Brings block k into this view (after block `after` when it isn't there), opens it if collapsed, scrolls to it and flashes it.
function blkShow(k, after) {
  if (!UI.lay.some((p) => p.id === k)) { const at = UI.lay.findIndex((p) => p.id === after), lay = UI.lay.slice(); lay.splice(at + 1, 0, { id: k, col: at < 0 ? 0 : UI.lay[at].col }); setLayout(lay); }
  if (UI.coll[k]) { delete UI.coll[k]; store.set('lookout.coll', UI.coll); collPaint(); }
  const b = $(`#live [data-blk="${CSS.escape(k)}"]`); b.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(b);
}
// A graph block's section; copies have a × that takes them out of the view.
function graphSection(k) {
  $('#live').insertAdjacentHTML('beforeend', `<section class="panel" data-blk="${esc(k)}" aria-label="Git graph"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}${I('branch')}<h2>Git graph</h2><span class="cnt" id="cnt-${esc(k)}"></span><span style="flex:1"></span><span id="sort-${esc(k)}"></span><button class="ghost gdup" data-act="gdup" aria-label="Duplicate" title="Add a copy of this block below it, to show another repo or worktree side by side">${I('copy')}<span class="bl">Duplicate</span></button>${k === 'graph' ? '' : `<button class="ghost" data-act="bclose" data-id="${esc(k)}" aria-label="Close this block" title="Close this block">×</button>`}</header><div class="pb gpb" id="b-${esc(k)}"></div></section>`);
  graphPaint(k); if (S.workflows.length) graphLoad(k); // before the snapshot the repo list is unknown; it loads them all
}
// Copies saved in this view's layout get their sections back.
function graphSections() { for (const p of UI.lay) if (p.id.startsWith('graph~') && !$(`#live [data-blk="${CSS.escape(p.id)}"]`)) graphSection(p.id); }
// The copy starts on the same repo, right below the block it came from.
function graphDup(k) {
  const c = `graph~${Date.now().toString(36)}`, at = UI.lay.findIndex((p) => p.id === k), lay = UI.lay.slice();
  store.set(gKey(c), gst(k).repo);
  graphSection(c);
  lay.splice(at + 1, 0, { id: c, col: UI.lay[at].col });
  setLayout(lay); collPaint();
  const b = $(`#live [data-blk="${CSS.escape(c)}"]`); b.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(b);
}
// Files: the workflow's folders (the Repos rows) as a tree, as in VS Code's and WebStorm's explorer: one root per folder, folders
// first, then files, by name; a folder's entries are read when it first opens (↻ reads the opened ones again). Painted on its own,
// like the graph, so the rest of the page re-rendering keeps its scroll. A row's key is "<root>\n<path>" ("" for the root itself);
// open folders are kept in lookout.fx (key -> true; a root is open unless set false).
const FX = { open: store.get('lookout.fx', {}), dirs: {}, sel: '', key: '' };
const fxOpen = (k) => FX.open[k] ?? k.endsWith('\n');
async function fxLoad(k) {
  const w = curWf(), [root, path] = k.split('\n');
  if (!w) return;
  try { FX.dirs[k] = (await gget(`/api/fs/list?${new URLSearchParams({ wf: w.id, root, path })}`)).entries; } catch (e) { FX.dirs[k] = { err: e.message }; }
  filesPaint(true);
}
const fxNote = (t, lv, bad) => `<div class="fxn${bad ? ' bad' : ''}" style="padding-left:4px">${'<span class="fxg"></span>'.repeat(lv)}<span class="fxc"></span><span class="fxi"></span>${esc(t)}</div>`;
// File-type icons, after WebStorm's: a colored badge or mark per kind of file, matched by name (first match wins), else a plain page.
const ftBadge = (t, bg, fg) => `<rect x="0.5" y="1.5" width="15" height="13" rx="2" fill="var(${bg})"/><text x="8" y="11" font-size="${t.length > 2 ? 5.5 : 7.5}" fill="var(${fg})">${t}</text>`;
const ftMark = (t, c, z = 9) => `<text x="8" y="${8 + z * .36}" font-size="${z}" fill="var(${c})">${t}</text>`;
const FT = {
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
const FT_BY = [
  [/^\.(git|docker|npm|prettier|eslint)ignore$/, 'ignore'], [/^\.gitlab-ci\.ya?ml$|^\.git(attributes|modules)$/, 'git'],
  [/^dockerfile|^docker-compose|^compose\.ya?ml$/i, 'docker'], [/^eslint\.config\.|^\.eslintrc/, 'eslint'], [/\.lock$/, 'lock'],
  [/\.(js|mjs|cjs|jsx)$/, 'js'], [/\.(ts|mts|cts|tsx)$/, 'ts'], [/\.(json|jsonc|jsonl)$/, 'json'], [/\.(md|mdx)$/i, 'md'],
  [/\.ya?ml$/, 'yml'], [/\.(html?|xml|vue|svelte)$/, 'html'], [/\.(css|scss|sass|less)$/, 'css'],
  [/\.(sh|zsh|bash|fish)$|^\.(zshrc|bashrc|zprofile|profile)$/, 'sh'], [/\.(png|jpe?g|gif|webp|svg|ico|bmp)$/i, 'img'],
  [/\.py$/, 'py'], [/\.go$/, 'go'], [/\.sql$/, 'sql'], [/^\.|\.(txt|env|ini|conf|cfg|toml|log)$|^(Procfile|LICENSE|Makefile)$/, 'text'],
];
function fxIcon(name, dir, o) {
  if (dir) return o ? `<span class="fxi">${I('fopen')}</span>` : `<span class="fxi fill">${I('folder')}</span>`;
  const t = FT_BY.find(([re]) => re.test(name));
  return t ? `<span class="fxi"><svg class="ft" viewBox="0 0 16 16" aria-hidden="true">${FT[t[1]]}</svg></span>` : `<span class="fxi">${I('doc')}</span>`;
}
function fxRow(k, name, lv, dir, title) {
  const o = dir && fxOpen(k);
  return `<button class="fxr${FX.sel === k ? ' on' : ''}" role="treeitem" aria-level="${lv + 1}" data-act="fx" data-id="${esc(k)}" draggable="true" data-ref="${esc(k.replace(/\n$/, '').replace('\n', '/'))}"${dir ? ` data-dir="1" aria-expanded="${o}"` : ''} title="${esc(title)}">${'<span class="fxg"></span>'.repeat(lv)}<span class="fxc">${dir ? I('tri') : ''}</span>${fxIcon(name, dir, o)}<span class="ell">${esc(name)}</span>${fxStar(k, name, dir)}</button>${o ? fxRows(k, lv + 1) : ''}`;
}
function fxRows(k, lv) {
  const d = FX.dirs[k];
  if (!d) { FX.dirs[k] = 1; fxLoad(k); }
  if (!d || d === 1) return fxNote('Loading…', lv);
  if (d.err) return fxNote(`Couldn't read this folder: ${d.err}`, lv, true);
  if (!d.length) return fxNote('Empty folder', lv);
  const [root, path] = k.split('\n');
  return d.map((e) => { const p = path ? `${path}/${e.n}` : e.n; return fxRow(`${root}\n${p}`, e.n, lv, e.d, `${root}/${p}`); }).join('');
}
// Repainted only when the workflow or its folders change, or (force) when a folder opens, closes or loads.
function filesPaint(force) {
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
// Favourites: chats from Discussion flow, files and folders from Files, docs and visuals, starred per workflow, newest first (page-only, like pins:
// lookout.favs: workflow id -> [{ id, t, name }]). Files and folders are "fx:" + their Files key, chats their agent id; t is chat, file, dir, doc or vis.
const favList = () => UI.favs[UI.wf] || [];
const isFav = (id) => favList().some((f) => f.id === id);
function favToggle(id, t, name) {
  const l = favList().filter((f) => f.id !== id);
  if (l.length === favList().length) l.unshift({ id, t, name });
  UI.favs[UI.wf] = l; store.set('lookout.favs', UI.favs);
  filesPaint(true); render(true);
}
const favTip = (on) => on ? 'Remove from Favourites' : 'Add to Favourites';
// lbl: with a label (hidden when narrow), as in a flow box's footer.
const favBtn = (id, t, name, lbl) => `<button class="${lbl ? '' : 'ghost '}favb" data-act="fav" data-id="${esc(id)}" data-t="${t}" data-name="${esc(name)}" aria-pressed="${isFav(id)}" aria-label="${favTip(isFav(id))}" title="${favTip(isFav(id))}">${I('star')}${lbl ? `<span class="bl">${isFav(id) ? 'In favourites' : 'Add to favourites'}</span>` : ''}</button>`;
// On a Files row (itself a button, so a span); roots aren't starred.
const fxStar = (k, name, dir) => k.endsWith('\n') ? '' : `<span class="fxfav${isFav(`fx:${k}`) ? ' on' : ''}" data-act="fav" data-id="${esc(`fx:${k}`)}" data-t="${dir ? 'dir' : 'file'}" data-name="${esc(name)}" title="${favTip(isFav(`fx:${k}`))}">${I('star')}</span>`;
const FAV_G = [['Chats', ['chat']], ['Files and folders', ['file', 'dir']], ['Docs', ['doc']], ['Visuals', ['vis']]];
function favsHTML() {
  const l = favList();
  if (!l.length) return `<div class="empty">Star a chat in Discussion flow, a file or folder in Files, or a doc or visual, to keep it here.</div>`;
  const row = (f) => {
    if (f.t === 'chat') {
      const a = A(f.id), b = a && a.kind === 'builtin';
      return `<div class="favr${a ? '' : ' gone'}"><button class="favo" data-act="favgo" data-id="${esc(f.id)}" data-t="chat" title="${a ? 'Open its chat' : 'This agent is gone'}"${a ? '' : ' disabled'}><span class="fxi">${I(!a || !a.parent ? 'terminal' : b ? 'bot' : 'branch')}</span><span class="ell">${esc(a ? a.title : f.name)}</span></button><span class="fpath faint ell">${a ? esc(nameOf(a)) : 'No longer there'}</span>${favBtn(f.id, f.t, f.name)}</div>`;
    }
    const fx = f.t === 'file' || f.t === 'dir', [root, path] = fx ? f.id.slice(3).split('\n') : [], v = !fx && (f.t === 'doc' ? S.docs : S.visuals).find((x) => x.id === f.id);
    const name = v ? v.title : f.name, gone = !fx && !v;
    const ic = fx ? fxIcon(f.name, f.t === 'dir', false) : `<span class="fxi">${I(f.t === 'doc' ? 'doc' : 'eye')}</span>`;
    const sub = fx ? `${base(root)}/${path}` : gone ? 'No longer there' : v.path;
    const tip = gone ? 'Its file is gone' : f.t === 'dir' ? 'Show it in Files' : 'Open it in the floating panel';
    return `<div class="favr${gone ? ' gone' : ''}"${gone ? '' : ` draggable="true" data-ref="${esc(fx ? `${root}/${path}` : v.file)}"`}><button class="favo" data-act="favgo" data-id="${esc(f.id)}" data-t="${f.t}" title="${tip}"${gone ? ' disabled' : ''}>${ic}<span class="ell">${esc(name)}</span></button><span class="fpath mono faint ell" title="${esc(fx ? `${root}/${path}` : sub)}">${esc(sub)}</span>${favBtn(f.id, f.t, f.name)}</div>`;
  };
  return FAV_G.map(([h, ts]) => { const g = l.filter((f) => ts.includes(f.t)); return g.length ? `<div class="sgrp"><div class="lbl">${h}</div>${g.map(row).join('')}</div>` : ''; }).join('');
}
// A starred folder: open it and the folders above it in Files, select it and scroll to it.
function fxReveal(k) {
  const [root, path] = k.split('\n'), ps = path.split('/');
  for (let i = 1; i <= ps.length; i++) FX.open[`${root}\n${ps.slice(0, i).join('/')}`] = true;
  delete FX.open[`${root}\n`]; store.set('lookout.fx', FX.open);
  FX.sel = k; FX.reveal = k; blkShow('files', 'wdirs'); filesPaint(true);
}
// A click selects; a click on the selected file opens it in the floating panel, as visuals and docs open.
function fxClick(k, dir) {
  if (!dir && FX.sel === k) return openVisual(`fx:${k}`);
  FX.sel = k;
  if (dir) { FX.open[k] = !fxOpen(k); if (FX.open[k] === k.endsWith('\n')) delete FX.open[k]; store.set('lookout.fx', FX.open); }
  filesPaint(true);
}
// [id, title, icon, count, body]; the mocks' bodies never change, Docs' and Visual's (count null) are painted with the rest
const SIDE = [
  ['favs', 'Favourites', 'star', null],
  ['docs', 'Docs', 'doc', null],
  ['vis', 'Visual', 'eye', null],
  ['wdirs', 'Repos', 'folder', null],
  ['files', 'Files', 'doc', null],
  ['repos', 'Where agents work', 'branch', null],
  ['chg', 'Changed files', 'pen', null],
  ['tasks', 'Tasks', 'terminal', null],
  ['dec', 'Decisions', 'diamond', MDEC.length, () => mockNote('Each decision links to the question it answers.') + `<div class="slist">${MDEC.map(([r, t, m]) => `<div class="dcard"><div class="row"><span class="ref">${r}</span><span style="flex:1">${t}</span></div><span class="faint" style="font-size:11px">${m}</span></div>`).join('')}</div>`],
  ['out', 'Outcomes', 'out', MOUT.length, () => mockNote('These become PRD, spec and plan items.') + `<ul class="mlist">${MOUT.map(([r, t, m]) => li(`<span class="ref">${r}</span>`, t, `from ${m}`)).join('')}</ul>`],
];
$('#live').insertAdjacentHTML('beforeend', SIDE.map(([id, n, ic, c, body]) => `<section class="panel" data-blk="${id}" aria-label="${n}"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}${I(ic)}<h2>${n}</h2><span class="cnt" id="cnt-${id}">${c ?? ''}</span><span style="flex:1"></span>${c === null ? `<span id="sort-${id}"></span><span id="arch-${id}"></span>` : ''}</header><div class="pb" id="b-${id}">${c === null ? '' : body()}</div></section>`).join(''));
graphSection('graph');
$('#live').insertAdjacentHTML('beforeend', `<section class="panel" data-blk="mock" aria-label="Phase"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}<h2 id="mockh"></h2><span class="mtag">Mock</span><span class="muted ell" id="mockn" style="font-size:12px;flex:1"></span></header><div class="pb" id="b-mock"></div></section>`);
function collPaint() {
  document.querySelectorAll('#live [data-blk]').forEach((b) => {
    const c = !!UI.coll[b.dataset.blk], btn = b.querySelector('.bcoll');
    b.classList.toggle('coll', c);
    btn.setAttribute('aria-expanded', !c); btn.title = c ? 'Expand' : 'Collapse'; btn.setAttribute('aria-label', c ? 'Expand this block' : 'Collapse this block');
  });
}
// A visual or a doc opens in one floating panel over the layout; opening another swaps its page. Its place and size are kept (lookout.vf),
// and fitted into the window when shown, without overwriting what was saved.
document.body.insertAdjacentHTML('beforeend', `<section class="vfloat" id="vf" hidden aria-label="Visual"><header>${I('eye')}<h2 class="ell"></h2><span class="faint" style="font-size:11px" id="vft"></span><button data-act="vedit" style="display:inline-flex;align-items:center;gap:4px" hidden>${I('pen')}Edit</button><button class="ghost" data-act="veditor" title="Choose the editor Edit opens files in" aria-label="Choose the editor" hidden>…</button><button data-act="vblock" data-move="1" title="Close this panel and show it in the layout as a block of its own">Move to a block</button><button data-act="vwin" style="display:inline-flex;align-items:center;gap:4px">${I('ext')}Open in window</button><button class="ghost" data-act="vclose" aria-label="Close this panel">×</button></header><iframe title="Visual"></iframe></section>`);
const VF = store.get('lookout.vf', { x: null, y: 72, w: 760, h: 540 });
let vfFitted = null; // the size vfFit gave it; only a different size is the user's own resize
function vfFit() {
  const p = $('#vf'), W = innerWidth, H = innerHeight, w = Math.min(VF.w, W - 16), h = Math.min(VF.h, H - 16);
  vfFitted = { w, h };
  Object.assign(p.style, { width: `${w}px`, height: `${h}px`, left: `${Math.max(8, Math.min(VF.x ?? (W - w) / 2, W - w - 8))}px`, top: `${Math.max(8, Math.min(VF.y, H - h - 8))}px` });
}
// A visual, a doc, or an image attached in a chat ("img:" + its name) by id, with the page that shows it.
function fileOf(id) {
  if (id.startsWith('img:')) return { title: 'Attached image', url: `/images/${encodeURIComponent(id.slice(4))}`, ic: 'image' };
  if (id.startsWith('df:')) { const [repo, path] = id.slice(3).split('\n'); const r = S.repos.find((x) => x.id === repo); return { title: `${base(path)} · diff`, url: `/files/diff?${new URLSearchParams({ repo, path })}`, ic: 'pen', file: r && `${r.top}/${path}` }; } // a Changed files row's diff
  if (id.startsWith('fx:')) { const [root, path] = id.slice(3).split('\n'); return { title: base(path), url: `/files/view?${new URLSearchParams({ root, path })}`, ic: 'doc', file: `${root}/${path}` }; } // a file from the Files block
  const v = S.visuals.find((x) => x.id === id), d = !v && S.docs.find((x) => x.id === id), t = !v && !d && S.templates.find((x) => x.id === id);
  return v ? { ...v, url: `/visuals/${id}`, ic: 'eye' } : d ? { ...d, url: `/docs/${id}`, ic: 'doc' } : t ? { ...t, title: t.name, url: `/templates/${id}`, ic: 'tpl' } : null;
}
// Showing another workflow: nothing of the one left stays on screen. The floating panel closes, an unsent "New agent" (its
// task, images and templates) waits for that workflow, its own layout loads, and the graphs read this one's repos.
function switchWf(id) {
  if (id === UI.wf) return;
  const stash = UI.newBy ||= {}, keep = { newChat: UI.newChat, draft: UI.drafts.new, atts: UI.atts.new, tpl: UI.tpl.new }, back = stash[id] || {};
  stash[UI.wf] = keep; delete stash[id];
  UI.newChat = back.newChat || null; UI.drafts.new = back.draft; UI.atts.new = back.atts; UI.tpl.new = back.tpl;
  (TK.openBy ||= {})[UI.wf] = TK.open;
  UI.wf = id; store.set('lookout.wf', id);
  closeVisual(); wfLook(); render(true); phasesPaint(); graphLoad();
}
// The selected workflow's own look (PER_WF): folds, heights, widths, sorts, archived toggles, chat columns and height, opened folders,
// the graphs' repos, and which task outputs are open.
function wfLook() {
  for (const [k, d] of Object.entries({ coll: {}, cColl: {}, chatH: 480, cols: 0, cSort: 0, dSort: 0, rSort: 0, vSort: 0, showArch: false, showDArch: false, showVArch: false, fbh: {}, lw: {} })) UI[k] = store.get(`lookout.${k}`, d);
  FX.open = store.get('lookout.fx', {});
  TK.open = (TK.openBy ||= {})[UI.wf] ||= {}; TK.edit = false;
  for (const [k, G] of Object.entries(GS)) Object.assign(G, { repo: store.get(gKey(k), ''), data: null, err: '', sel: null, det: {}, diff: {}, n: 300, opts: '' });
  for (const pb of document.querySelectorAll('#live [data-blk] > .pb[data-kh]')) pb.style.height = UI.fbh[pb.parentElement.dataset.blk] ? `${UI.fbh[pb.parentElement.dataset.blk]}px` : '';
  setChatH(UI.chatH);
}
function openVisual(id) {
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
function closeVisual() { const p = $('#vf'); p.hidden = true; p.querySelector('iframe').src = 'about:blank'; }
// Its own window is named after the file, so opening it again reloads that window and brings it to the front.
function popVisual(id) { const v = fileOf(id), w = v && window.open(v.url, `lookout-visual-${id}`); if (w) w.focus(); }
// Every block whose body can be resized (CSS resize on its .pb) keeps the height it was dragged to, per block in lookout.fbh,
// so a new resizable block needs nothing more; layoutPaint runs this after any block is added. A collapsed or hidden block measures 0 and is skipped.
function keepHeights() {
  for (const pb of document.querySelectorAll('#live [data-blk] > .pb')) {
    if (pb.dataset.kh || getComputedStyle(pb).resize === 'none') continue;
    const k = pb.parentElement.dataset.blk; pb.dataset.kh = 1;
    if (UI.fbh[k]) pb.style.height = `${UI.fbh[k]}px`;
    new ResizeObserver(() => { const h = pb.offsetHeight; if (!h || h === UI.fbh[k] || !pb.isConnected) return; UI.fbh[k] = h; store.set('lookout.fbh', UI.fbh); }).observe(pb);
  }
}
// A file as a block (id "f:" + its id), placed after Chats; it is saved with the layout and re-created once the server's snapshot lists the file.
// It belongs to the workflow it was added in (its layout entry's wf) and shows only there; the rest of the layout is shared.
function fileSection(k, id, v) {
  $('#live').insertAdjacentHTML('beforeend', `<section class="panel fblk" data-blk="${esc(k)}" aria-label="${esc(v.title)}"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}${I(v.ic)}<h2 class="ell" style="flex:1">${esc(v.title)}</h2><button class="ghost" data-act="vwin" data-id="${esc(id)}" title="Open in its own window" aria-label="Open in its own window">${I('ext')}</button><button class="ghost" data-act="fbclose" data-id="${esc(k)}" aria-label="Close this block" title="Close this block">×</button></header><div class="pb"><iframe title="${esc(v.title)}" src="${esc(v.url)}"></iframe></div></section>`);
}
// Saved file blocks of this view get their sections back; ones whose file is gone leave its layout. Before the snapshot nothing is known yet.
// A workflow's first layout, copied from the one all workflows used to share, drops the file blocks and graph copies of other workflows
// (by their wf, else by the workflow their file or repo belongs to) and is saved as its own.
function fileSections() {
  if (!S.workflows.length) return;
  const has = (k) => $(`#live [data-blk="${CSS.escape(k)}"]`), old = UI.layOld;
  const wfOf = (b) => b.wf || (b.id.startsWith('f:') ? fileWf(b.id.slice(2)) : b.id.startsWith('graph~') ? fileWf(`df:${gst(b.id).repo}`) : null);
  const lay = UI.lay.filter((b) => (!b.id.startsWith('f:') || has(b.id) || fileOf(b.id.slice(2))) && !(old && wfOf(b) && wfOf(b) !== UI.wf)).map(({ wf, ...b }) => b);
  UI.layOld = false;
  for (const b of lay) if (b.id.startsWith('f:') && !has(b.id)) fileSection(b.id, b.id.slice(2), fileOf(b.id.slice(2)));
  if (old || lay.length !== UI.lay.length) setLayout(lay);
}
// The workflow a file belongs to (only for layouts saved before each workflow had its own): its writer's, the one whose folder holds it, its repo's agent's, or a template's own; null when unknown.
function fileWf(id) {
  const ag = (a) => (a && a.wf) || null;
  if (id.startsWith('fx:')) { const root = id.slice(3).split('\n')[0], w = S.workflows.find((x) => foldersOf(x).includes(root)); return w ? w.id : null; }
  if (id.startsWith('df:')) { const r = S.repos.find((x) => x.id === id.slice(3).split('\n')[0]); return ag(r && A(r.agent)); }
  const v = S.visuals.find((x) => x.id === id) || S.docs.find((x) => x.id === id), t = !v && S.templates.find((x) => x.id === id);
  return v ? ag(A(v.agent)) : (t && t.wf) || null;
}
function fileBlock(id) {
  const k = `f:${id}`, v = fileOf(id);
  if (!v) return;
  if (!UI.lay.some((p) => p.id === k)) {
    fileSection(k, id, v);
    const at = UI.lay.findIndex((p) => p.id === 'chats'), lay = UI.lay.slice();
    lay.splice(at + 1, 0, { id: k, col: at < 0 ? 0 : UI.lay[at].col });
    setLayout(lay); collPaint();
  }
  const b = $(`#live [data-blk="${CSS.escape(k)}"]`);
  b.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(b);
}
new ResizeObserver(() => { const p = $('#vf'); if (p.hidden || (p.offsetWidth === vfFitted.w && p.offsetHeight === vfFitted.h)) return; VF.w = p.offsetWidth; VF.h = p.offsetHeight; store.set('lookout.vf', VF); }).observe($('#vf'));
addEventListener('resize', () => { if (!$('#vf').hidden) vfFit(); });

/* ---------- render ---------- */
let raf = 0;
function render(now) {
  cancelAnimationFrame(raf);
  if (now) return paint();
  raf = requestAnimationFrame(paint);
}
// Each conversation's scroll position: 'end' (follows new messages) or a pixel offset. A hidden one (its block
// collapsed) can't be measured, so it keeps the position it had and gets it back when the block opens.
const convScroll = {};
function saveScroll() { document.querySelectorAll('[data-conv]').forEach((c) => { if (c.clientHeight) convScroll[c.dataset.conv] = c.scrollHeight - c.scrollTop - c.clientHeight < 30 ? 'end' : c.scrollTop; }); }
function restoreScroll() { document.querySelectorAll('[data-conv]').forEach((c) => { const s = convScroll[c.dataset.conv]; c.scrollTop = s === undefined || s === 'end' ? c.scrollHeight : s; }); }
function toEnd(id) { const c = document.querySelector(`[data-conv="${CSS.escape(id)}"]`); if (c) c.scrollTop = c.scrollHeight; convScroll[id] = 'end'; }
function paint() {
  if (dragChat) return void (paintLater = true); // re-rendering would drop the chat being dragged
  // Keep focus, caret and each conversation's scroll position across the full re-render. Focus comes back with preventScroll:
  // a plain focus() scrolls the page to the chat on every update, even when you've scrolled away to read something else.
  const ae = document.activeElement, draft = ae && ae.dataset && ae.dataset.draft, sel = draft && [ae.selectionStart, ae.selectionEnd], grip = ae && ae.matches && ae.matches('.chgrip');
  saveScroll();
  $('#chats').innerHTML = chatsHTML();
  try { // a block that fails to render must not leave the chats scrolled to the top and the message box unfocused
    $('#cols').innerHTML = segHTML('cols', 'Chat columns', [[0, 'Auto', 'One column per open chat'], [1, '1', '1 column'], [2, '2', '2 columns'], [3, '3', '3 columns']]);
    $('#flow').innerHTML = flowHTML(); $('#farch').innerHTML = archToggleHTML(Object.values(S.agents).filter((a) => inWf(a) && isArch(a)).length, UI.showArch, 'showarch');
    for (const [k, [, show, act, , , sort]] of Object.entries(FILES)) { $(`#b-${k}`).innerHTML = filesHTML(k); $(`#sort-${k}`).innerHTML = (k === 'vis' ? `<button class="ghost tplb" data-act="tpls" aria-label="Templates" title="Rename, move or delete visual templates">${I('tpl')}<span class="bl">Templates</span></button>` : '') + sortHTML(sort); $(`#cnt-${k}`).textContent = wfFiles(k).length || ''; $(`#arch-${k}`).innerHTML = archToggleHTML(filesArchN(k), UI[show], act); }
    $('#b-wdirs').innerHTML = wdirsHTML(); $('#sort-wdirs').innerHTML = `<button class="ghost" data-act="wfrename" title="Add or remove this workflow's folders">Edit folders</button>`; $('#cnt-wdirs').textContent = wfDirs().length;
    filesPaint();
    $('#b-favs').innerHTML = favsHTML(); $('#cnt-favs').textContent = favList().length || '';
    if (live && UI.wf && TK.key !== `${UI.wf}\n${wfDirs().join('\n')}`) tasksLoad();
    if (!dragTask) $('#b-tasks').innerHTML = tasksHTML(); // not while a task is dragged: re-rendering would drop it
    $('#sort-tasks').innerHTML = `<span class="row" style="gap:4px"><button class="ghost" data-act="tedmode" aria-pressed="${TK.edit}" title="${TK.edit ? 'Back to running tasks' : 'Add, change, delete and reorder tasks'}">${TK.edit ? 'Done' : 'Edit'}</button><button class="ghost" data-act="treload" title="Read the tasks.json files again" aria-label="Reload the tasks">↻</button></span>`; $('#cnt-tasks').textContent = TK.roots.reduce((t, g) => t + g.tasks.length, 0) || '';
    $('#b-repos').innerHTML = reposHTML(); $('#sort-repos').innerHTML = sortHTML('rSort', 'repos', 'Newest first by when an agent last worked there'); $('#cnt-repos').textContent = new Set(repoRows().map((r) => r.id)).size || '';
    $('#b-chg').innerHTML = chgHTML(); $('#sort-chg').innerHTML = chgSortHTML(); $('#cnt-chg').textContent = chgN() || '';
  } finally {
    restoreScroll();
    if (draft) { const t = document.querySelector(`[data-draft="${CSS.escape(draft)}"]`); if (t) { t.focus({ preventScroll: true }); t.setSelectionRange(...sel); } }
    if (grip) { const g = $('#chats .chgrip'); if (g) g.focus({ preventScroll: true }); }
  }
  const so = $('#chats .slr.on'), sm = so && so.parentElement; // scroll only the command list, never the page
  if (sm) sm.scrollTop = Math.min(so.offsetTop, Math.max(sm.scrollTop, so.offsetTop + so.offsetHeight - sm.clientHeight));
  $('#wfs').innerHTML = wfsHTML();
  const w = curWf();
  document.documentElement.style.setProperty('--wf-h', w && Number.isFinite(w.hue) ? w.hue : 195);
  $('#wfname').textContent = w ? w.name : '';
  const all = Object.values(S.agents).filter(inWf), own = all.filter(owned);
  const cost = own.reduce((t, a) => t + ((a.usage && a.usage.cost) || 0), 0);
  $('#sum').textContent = live ? `${own.length} agent${own.length === 1 ? '' : 's'} you started · ${all.length - own.length} built-in sub-agent${all.length - own.length === 1 ? '' : 's'} · ${own.filter((a) => a.status === 'working').length} working · $${cost.toFixed(4)} list price, billed to your subscription` : 'Disconnected from the server, reconnecting…';
}

function segHTML(k, label, opts) {
  return `<span class="row segw"><span class="muted" style="font-size:12px">${label}</span><span class="seg" role="group" aria-label="${label}">${opts.map(([n, t, tip]) => `<button data-act="seg" data-k="${k}" data-n="${n}" aria-pressed="${UI[k] === n}" title="${tip}">${t}</button>`).join('')}</span></span>`;
}

/* ---------- layout: blocks are moved between columns by dragging their header grip ---------- */
// The block sections are moved, never re-created, so their contents and listeners survive.
function layoutPaint() {
  keepHeights();
  const live = $('#live'), n = UI.lc;
  const blks = Object.fromEntries([...live.querySelectorAll('[data-blk]')].map((b) => [b.dataset.blk, b]));
  const cols = [...Array(n)].map((_, i) => { const c = document.createElement('div'); c.className = 'lcol'; c.dataset.lcol = i; return c; });
  for (const p of UI.lay) {
    const b = blks[p.id]; if (!b) continue;
    const c = Math.min(p.col, n - 1);
    cols[c].append(b);
  }
  const rows = UI.lr.map((k, r) => {
    const row = document.createElement('div'), rc = cols.slice(rowStart(r), rowStart(r) + k);
    row.className = 'lrow'; row.dataset.lrow = r; row.style.setProperty('--lc', k);
    const names = (cs) => cs.flatMap((c) => [...c.querySelectorAll(':scope > [data-blk] > header h2')].map((h) => h.textContent)).join(' · ') || 'No blocks';
    rc.forEach((c) => { const i = +c.dataset.lcol, f = UI.cc.c.includes(i); c.classList.toggle('ccoll', f);
      c.insertAdjacentHTML('beforeend', `<button class="cbar" data-act="ccoll" data-i="${i}" title="Unfold this column">${I('foldh')}<span class="ell">${esc(names([c]))}</span></button>`);
      if (k > 1 && !f) c.insertAdjacentHTML('beforeend', `<button class="ghost ccb" data-act="ccoll" data-i="${i}" aria-label="Fold this column" title="Fold this column to a narrow strip; the other columns in its row get the room">${I('foldh')}</button>`); });
    const last = rc.filter((c) => !c.classList.contains('ccoll')).pop();
    if (UI.lr.length > 1 && last) last.insertAdjacentHTML('beforeend', `<button class="ghost ccb rcb" data-act="rcoll" data-i="${r}" aria-label="Fold this row" title="Fold this row to a bar; the rows below move up">${I('foldv')}</button>`);
    row.classList.toggle('rcoll', UI.lr.length > 1 && UI.cc.r.includes(r));
    row.insertAdjacentHTML('afterbegin', `<button class="rbar" data-act="rcoll" data-i="${r}" title="Unfold this row">${I('foldv')}<b>Row ${r + 1}</b><span class="ell">${esc(names(rc))}</span></button>`);
    rc.slice(0, -1).forEach((c, i) => c.insertAdjacentHTML('beforeend', `<div class="csplit" data-r="${r}" data-i="${i}" role="separator" aria-orientation="vertical" aria-label="Width of column ${i + 1} and ${i + 2}${UI.lr.length > 1 ? ` in row ${r + 1}` : ''}" tabindex="0" title="Drag to change column widths; double-click to make them equal"></div>`));
    row.append(...rc); return row;
  });
  const off = document.createElement('div'); off.hidden = true; // blocks not on this view wait here, contents intact
  off.append(...Object.values(blks).filter((b) => !cols.includes(b.parentNode)));
  live.replaceChildren(...rows, off);
  UI.lr.forEach((_, r) => colWidths(r, UI.lw[wKey(r)]));
  // The column switch sets a one-row layout; with more rows each row's columns are set in Arrange.
  for (const x of [$('#lcseg').previousElementSibling, $('#lcseg'), $('#lcn')]) x.hidden = UI.lr.length > 1;
  $('#lcn').value = n > 3 ? n : ''; // the presets cover 1 to 3
  document.querySelectorAll('#lcseg button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.n === n));
}
const rowStart = (r, lr = UI.lr) => lr.slice(0, r).reduce((t, x) => t + x, 0);
const rowOf = (c) => { let r = 0; while (r < UI.lr.length - 1 && c >= rowStart(r + 1)) r++; return r; };
// Column widths are kept per row and its column count as fr values, shared by all views (row 1 by count alone); none means equal columns.
const wKey = (r, lr = UI.lr) => r ? `${r}.${lr[r]}` : lr[0];
function colWidths(r, w, save) {
  const k = wKey(r), row = $(`#live > .lrow[data-lrow="${r}"]`), r0 = rowStart(r);
  if (w) UI.lw[k] = w; else delete UI.lw[k];
  // a folded column keeps its width for when it unfolds
  if (row) row.style.setProperty('--lt', [...Array(UI.lr[r])].map((_, j) => UI.cc.c.includes(r0 + j) ? '34px' : `minmax(0,${(w ? w[j] : 1).toFixed(3)}fr)`).join(' '));
  if (save) store.set('lookout.lw', UI.lw);
}
// Move the divider after column i of row r by dx pixels: column i and the next one trade width, each keeping at least 240px.
function moveSplit(r, i, dx, px) {
  const sum = px[i] + px[i + 1], a = Math.min(sum - 240, Math.max(240, px[i] + dx));
  if (sum < 480) return;
  const w = px.slice(); w[i] = a; w[i + 1] = sum - a;
  const f = (j) => UI.cc.c.includes(rowStart(r) + j), old = UI.lw[wKey(r)], open = w.filter((_, j) => !f(j));
  const avg = open.reduce((t, x) => t + x, 0) / open.length;
  colWidths(r, w.map((x, j) => f(j) ? (old ? old[j] : 1) : x / avg));
}
const colPx = (r) => [...document.querySelectorAll(`#live > .lrow[data-lrow="${r}"] > .lcol`)].map((c) => c.getBoundingClientRect().width);
// Each workflow has its own layout, and in it each phase view its own blocks, rows and columns: Brainstorm keeps lookout.lay@<wf> /
// lookout.lc@<wf> / lookout.lr@<wf>, view p keeps lookout.lay.p@<wf> / … (by default just its mock). A workflow with none yet starts
// from the layout all workflows used to share (lookout.lay, lookout.lay.p, …). Column widths are per row and column count, shared by all.
const viewKey = (k, p) => p ? `lookout.${k}.${p}` : `lookout.${k}`;
const layKey = (k, p) => `${viewKey(k, p)}@${UI.wf}`;
const layGet = (k, p, d) => store.get(layKey(k, p), store.get(viewKey(k, p), d));
function viewLoad(p) {
  UI.view = p; UI.layWf = UI.wf; UI.layOld = store.get(layKey('lay', p)) == null;
  UI.lay = layGet('lay', p, p ? [{ id: 'mock', col: 0 }] : UI.lay0);
  UI.lc = layGet('lc', p, 1);
  UI.lr = rowsOf(layGet('lr', p), UI.lc);
  UI.cc = layGet('cc', p, CC0());
  graphSections(); fileSections(); layoutPaint(); collPaint();
}
// Blocks this view can add from Arrange: the fixed ones (the mock only on views that have one); file blocks come from their rows.
const BLKS = () => ['chats', 'flow', 'favs', 'docs', 'vis', 'wdirs', 'files', 'repos', 'chg', 'tasks', 'graph', 'dec', 'out', ...(UI.view ? ['mock'] : [])];
function setLayout(lay, lr = UI.lr) {
  if (lr !== UI.lr) ccSet(CC0());
  UI.lay = lay; UI.lr = lr; UI.lc = lr.reduce((t, x) => t + x, 0);
  store.set(layKey('lay', UI.view), lay); store.set(layKey('lc', UI.view), UI.lc); store.set(layKey('lr', UI.view), lr);
  layoutPaint();
}
function ccSet(cc) { UI.cc = cc; store.set(layKey('cc', UI.view), cc); }
// Fold or unfold column or row i (k = 'c' or 'r').
function ccToggle(k, i) {
  const l = UI.cc[k]; ccSet({ ...UI.cc, [k]: l.includes(i) ? l.filter((x) => x !== i) : [...l, i] });
  saveScroll(); layoutPaint(); restoreScroll();
}
// Move a block to column col; before = id of the block it should sit above, or null for the end of that column.
function moveBlock(id, col, before) {
  const lay = UI.lay.map((p) => ({ ...p, col: Math.min(p.col, UI.lc - 1) })), it = lay.find((p) => p.id === id);
  lay.splice(lay.indexOf(it), 1); it.col = col;
  const at = before ? lay.findIndex((p) => p.id === before) : -1;
  if (at < 0) lay.push(it); else lay.splice(at, 0, it);
  setLayout(lay);
}
// The columns as a list {r: row, c: column}, top row first; rows, columns and their blocks change by editing it and passing it to reshape.
const colList = () => UI.lr.flatMap((k, r) => [...Array(k)].map((_, i) => ({ r, c: rowStart(r) + i })));
// Rebuild the layout from an edited column list, in its new order: entries with the same r form a row (a new r makes a new row,
// c = -1 a new empty column). Blocks go with their column; those of a column left out go to the column at index home.
// A row keeps its widths if it still has all its columns and no new ones.
function reshape(cols, home = 0) {
  const n = UI.lc, rs = [...new Set(cols.map((x) => x.r))], lr = rs.map((r) => cols.filter((x) => x.r === r).length);
  const lw = rs.map((r) => { const cs = cols.filter((x) => x.r === r), w = UI.lw[wKey(r)];
    return w && typeof r === 'number' && cs.length === UI.lr[r] && cs.every((x) => x.c >= 0 && rowOf(x.c) === r) ? cs.map((x) => w[x.c - rowStart(r)]) : null; });
  lr.forEach((_, r) => { if (lw[r]) UI.lw[wKey(r, lr)] = lw[r]; else delete UI.lw[wKey(r, lr)]; });
  store.set('lookout.lw', UI.lw);
  setLayout(UI.lay.map((p) => { const i = cols.findIndex((x) => x.c === Math.min(p.col, n - 1)); return { ...p, col: i < 0 ? Math.min(home, cols.length - 1) : i }; }), lr);
}
// Move column from next to column to (after it if after), in that column's row; a row left with no columns goes away.
function moveCol(from, to, after) {
  const l = colList(), it = l.find((x) => x.c === from); l.splice(l.indexOf(it), 1);
  const t = l.find((x) => x.c === to); it.r = t.r;
  l.splice(l.indexOf(t) + (after ? 1 : 0), 0, it);
  reshape(l);
}
// Move row from above row to (below it if after).
function moveRow(from, to, after) {
  const order = UI.lr.map((_, r) => r).filter((r) => r !== from);
  order.splice(order.indexOf(to) + (after ? 1 : 0), 0, from);
  reshape(order.flatMap((r) => colList().filter((x) => x.r === r)));
}
const addRow = () => reshape([...colList(), { r: 'new', c: -1 }]);
// Split a row: one more column at its right end.
function addCol(r) { const l = colList(); l.splice(rowStart(r) + UI.lr[r], 0, { r, c: -1 }); reshape(l); }
// Removing a column or a row moves its blocks to the column before it (the first one if there is none).
const delCol = (c) => reshape(colList().filter((x) => x.c !== c), Math.max(0, c - 1));
const delRow = (r) => reshape(colList().filter((x) => x.r !== r), Math.max(0, rowStart(r) - 1));
// Arrange: every block as a placeholder card in its column; Chats lists its open chats' titles, the rest show their title only.
// With what = 'chats' it arranges the chats inside the Chats block instead: one card per open chat, in the block's own columns.
function arrangeHTML(what) {
  if (what === 'chats') {
    const open = curChats().filter((id) => inWf(A(id)));
    const cards = open.map((id) => { const a = A(id); return `<div class="arrc" draggable="true" data-arr="${esc(id)}" data-act="arrgo" data-id="${esc(id)}" title="Drag to move; click to go to this chat"><b class="ell">${a.kind !== 'top' ? '↳ ' : ''}${esc(a.title)}</b><span>${esc(nameOf(a))}</span><i></i><i style="width:60%"></i></div>`; });
    return `<h2>Arrange chats</h2><p>Drag a chat to another place; the chats behind change when you drop it.</p><div class="arr arrg" style="--lc:${UI.cols || open.length}">${cards.join('')}</div><div class="acts"><button class="pri" data-act="dlgx">Done</button></div>`;
  }
  const n = UI.lc, blks = Object.fromEntries([...document.querySelectorAll('#live [data-blk]')].map((b) => [b.dataset.blk, b]));
  const card = (id) => {
    const b = blks[id]; if (!b) return '';
    const body = UI.coll[id] ? '<span>Collapsed</span>' : id === 'chats' ? curChats().filter((x) => inWf(A(x))).map((x) => `<span class="ell">${esc(A(x).title)}</span>`).join('') || '<span>No open chats</span>' : '<i></i><i style="width:60%"></i>';
    return `<div class="arrc${UI.coll[id] ? ' coll' : ''}" draggable="true" data-arr="${esc(id)}" data-act="arrgo" data-id="${esc(id)}" title="Drag to move; click to go to this block"><b class="ell" style="padding-right:22px">${esc(b.getAttribute('aria-label'))}</b>${body}<button class="ghost arrx" data-act="arrdel" data-id="${esc(id)}" aria-label="Remove from this view" title="Remove from this view">×</button></div>`;
  };
  const col = (i, j) => `<div class="arrcol" data-acol="${i}">${n > 1 ? `<div class="arrch" draggable="true" data-acolgrip="${i}" title="Drag onto another column, in this row or another, to move this column there"><span aria-hidden="true">⠿</span>Column ${j + 1}<button class="ghost arrx" data-act="arrcoldel" data-i="${i}" aria-label="Remove this column" title="Remove this column; its blocks move to the column before it">×</button></div>` : ''}${UI.lay.filter((p) => Math.min(p.col, n - 1) === i).map((p) => card(p.id)).join('')}</div>`;
  const many = UI.lr.length > 1, rows = UI.lr.map((k, r) => `<div class="arrrow" data-arow="${r}"><div class="arrrh">${many ? `<span draggable="true" data-arowgrip="${r}" title="Drag onto another row to move this row there"><span aria-hidden="true">⠿</span>Row ${r + 1}</span>` : '<span></span>'}<button data-act="arrcoladd" data-i="${r}" title="Split this row: one more column at its right end">Add column</button>${many ? `<button data-act="arrrowdel" data-i="${r}" title="Its blocks move to the row above">Remove row</button>` : ''}</div><div class="arr" style="--lc:${k}">${[...Array(k)].map((_, j) => col(rowStart(r) + j, j)).join('')}</div></div>`);
  return `<h2>Arrange blocks</h2><p>Drag a block to another place, column or row, or a column or row by its title to another position; the page behind changes when you drop it.</p><div class="arrs">${rows.join('')}</div><div class="row" style="margin-top:10px"><button data-act="arrrowadd">Add row</button></div>${addHTML()}<div class="acts"><button class="pri" data-act="dlgx">Done</button></div>`;
}
// The blocks this view doesn't have yet; adding one puts it at the end of the first column.
function addHTML() {
  const l = BLKS().filter((id) => !UI.lay.some((p) => p.id === id));
  return l.length ? `<div class="row" style="margin-top:12px;flex-wrap:wrap"><span class="muted" style="font-size:12px">Add to this view</span>${l.map((id) => `<button data-act="arradd" data-id="${id}">${esc($(`#live [data-blk="${id}"]`).getAttribute('aria-label'))}</button>`).join('')}</div>` : '';
}

/* ---------- workflows: each one holds its own agents, chats and phase views ---------- */
function wfsHTML() {
  const rows = [...S.workflows].sort(byAge).map((w) => {
    const ag = Object.values(S.agents).filter((a) => a.wf === w.id), n = ag.filter(owned).length, work = ag.filter((a) => a.status === 'working').length;
    return `<button class="wf${w.id === UI.wf ? ' on' : ''}" data-act="wf" data-id="${w.id}" aria-current="${w.id === UI.wf ? 'page' : 'false'}" style="--wf-h:${w.hue ?? 195}">${work ? '<span class="fst working" title="Working"></span>' : '<span class="sw" aria-hidden="true"></span>'}<b class="ell">${esc(w.name)}</b><small>${n} agent${n === 1 ? '' : 's'}${work ? ` · ${work} working` : ''} · ${(PH[w.phase] || PH[0]).n}</small></button>${w.id === UI.wf ? '<button class="ghost" data-act="wfrename" aria-label="Edit this workflow">Edit</button>' : ''}`;
  }).join('');
  return `${rows}<button data-act="wfnew">New workflow</button>`;
}

/* ---------- dialogs ---------- */
// Top bar color for a workflow: 24 hues 15° apart, shown in this theme's shade. Hues other workflows use are dimmed but still pickable.
function huesHTML(w) {
  const used = new Map(S.workflows.filter((x) => x !== w && Number.isFinite(x.hue)).map((x) => [x.hue, x.name]));
  const cur = w && Number.isFinite(w.hue) ? w.hue : null;
  return `<fieldset class="hues"><legend>Color${w ? '' : ' (leave unpicked to get the one least like the others)'}</legend>${[...Array(24)].map((_, i) => { const h = i * 15, u = used.get(h);
    return `<label class="hue${u ? ' used' : ''}" style="--wf-h:${h}" title="${u ? `Used by ${esc(u)}` : `Hue ${h}`}"><input type="radio" name="wfhue" value="${h}"${h === cur ? ' checked' : ''} aria-label="${u ? `Hue ${h}, used by ${esc(u)}` : `Hue ${h}`}"></label>`; }).join('')}</fieldset>`;
}
// Visual templates: global ones (every workflow, every repo) and the current workflow's own.
const myTpls = () => S.templates.filter((t) => !t.wf || t.wf === UI.wf);
const inp = 'background:var(--surface);border:1px solid var(--line-2);border-radius:6px;padding:4px 8px;font-size:12px';
// Save a visual as a template (d.src), or rename or move one (d.id); d.back is the dialog to return to.
function tplDlgHTML(d) {
  const t = d.id && S.templates.find((x) => x.id === d.id), v = !t && S.visuals.find((x) => x.id === d.src), w = curWf(), wf = t ? t.wf : UI.wf;
  if (!t && !v) return `<h2>Gone</h2><p>That ${d.id ? 'template' : 'visual'} no longer exists.</p><div class="acts"><button data-act="dlgback">Close</button></div>`;
  const opt = (val, label, hint) => `<label style="flex-direction:row;align-items:flex-start;gap:6px;color:var(--fg)"><input type="radio" name="tplscope" value="${esc(val)}"${(wf || '') === val ? ' checked' : ''}><span>${label}<br><span class="faint">${hint}</span></span></label>`;
  return `<h2>${t ? 'Edit template' : 'Save as template'}</h2><p>${t ? 'Rename it, say what it is for, or change which workflows can use it.' : `Keeps a copy of <b>${esc(v.title)}</b>. Pick it with "Use template" in a chat, and the agent builds its visual companion pages from it.`}</p>
    <label>Name<input data-f="name" value="${esc(t ? t.name : v.title)}" maxlength="60" style="${inp}"></label>
    <label>What it's for (optional)<textarea data-f="desc" rows="2" maxlength="300" placeholder="For example: comparing 2 to 4 options side by side" style="${inp};font-family:inherit;resize:vertical">${esc(t ? t.desc : '')}</textarea><span class="faint">Shown here when you pick one, and sent to the agent with the template.</span></label>
    <fieldset style="border:0;margin:0;padding:0;display:flex;flex-direction:column;gap:6px"><legend class="muted" style="font-size:12px;padding:0;margin-bottom:4px">Use it in</legend>
      ${opt(UI.wf, `Only ${esc(w ? w.name : 'this workflow')}`, 'This workflow')}
      ${opt('', 'All workflows', 'Every workflow, in every repo')}</fieldset>
    ${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="dlgback">Cancel</button><button class="pri" data-act="dlgok">${t ? 'Save' : 'Save template'}</button></div>`;
}
// The template list: rename, move, delete, preview; opened from a composer (d.for), each row can also be added to the message.
function tplsDlgHTML(d) {
  const ts = myTpls(), w = curWf();
  const row = (t) => d.del === t.id
    ? `<li><span class="ell" style="flex:1">Delete <b>${esc(t.name)}</b>?</span><button data-act="tpldelno">Keep it</button><button class="danger" data-act="tpldelok" data-id="${t.id}">Delete</button></li>`
    : `<li><button class="tthumb" data-act="tplview" data-id="${t.id}" title="Preview it" aria-label="Preview ${esc(t.name)}"><iframe src="/templates/${t.id}" tabindex="-1" loading="lazy" scrolling="no" title="${esc(t.name)}"></iframe></button>
      <div class="tb"><b class="ell" title="${esc(t.name)}">${esc(t.name)}</b>${t.desc ? `<span class="td">${esc(t.desc)}</span>` : '<span class="td faint">No description</span>'}
      <div class="row" style="gap:6px;flex-wrap:wrap"><button data-act="tpledit" data-id="${t.id}">Edit</button><button data-act="tpldel" data-id="${t.id}">Delete</button>${d.for ? `<button class="pri" data-act="tpluse" data-id="${t.id}"${tplsFor(d.for).includes(t.id) ? ' disabled' : ''}>Use</button>` : ''}</div></div></li>`;
  const grp = (h, l) => l.length ? `<div class="flds"><span class="muted" style="font-size:12px">${h}</span><ul class="tlist">${l.map(row).join('')}</ul></div>` : '';
  return `<h2>Visual templates</h2><p>${d.for ? 'Pick one to send with your message. The agent gets its HTML and builds its visual companion pages from it, keeping its look and layout.' : 'Save one from a visual with the template button on its row in the Visual block.'}</p>
    ${ts.length ? grp(`Only ${esc(w ? w.name : 'this workflow')}`, ts.filter((t) => t.wf)) + grp('All workflows', ts.filter((t) => !t.wf)) : '<p class="faint">No templates yet. Save a visual you like as a template from its row in the Visual block.</p>'}
    ${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="dlgx">Close</button></div>`;
}
function dlgHTML(d) {
  if (d.kind === 'arrange') return arrangeHTML(d.what);
  if (d.kind === 'tpl') return tplDlgHTML(d);
  if (d.kind === 'tpls') return tplsDlgHTML(d);
  if (d.kind === 'task') return taskDlgHTML(d);
  if (d.kind === 'editor') return `<h2>Editor</h2><p>The command Edit runs to open a file. <span class="mono">{file}</span> is the file's full path; without it the path goes at the end. Quotes group words; no shell.</p>
    <label>Command<input data-f="editor" value="${esc(S.editor)}" placeholder="neovide {file}" class="mono" style="background:var(--surface);border:1px solid var(--line-2);border-radius:6px;padding:4px 8px;font-size:12px"></label>
    <p class="faint" style="font-size:11px">For example <span class="mono">neovide {file}</span>, <span class="mono">code -g {file}</span>, <span class="mono">idea {file}</span>, <span class="mono">open -a TextEdit {file}</span>.</p>${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">Save editor</button></div>`;
  const models = (sel) => `<label>Model<select data-f="model">${S.models.map((m) => `<option ${m === sel ? 'selected' : ''}>${m}</option>`).join('')}</select></label>`;
  const err = d.err ? `<div class="err">${esc(d.err)}</div>` : '';
  if (d.kind === 'wfname' && d.confirm) { const w = curWf(), n = Object.values(S.agents).filter((a) => a.wf === UI.wf && a.pid).length;
    return `<h2>Delete ${esc(w ? w.name : 'this workflow')}?</h2><p>${n ? `Stops its ${n} running agent${n === 1 ? '' : 's'} and moves` : 'Moves'} the workflow's file and its agents' logs to <span class="mono">${esc(S.store)}/trash</span>. Claude Code's own session files stay where they are.</p>
    ${err}<div class="acts"><button data-act="wfdelno">Keep it</button><button class="pri danger" data-act="wfdelok">Delete workflow</button></div>`; }
  if (d.kind === 'wf' || d.kind === 'wfname') { const w = curWf(); const ed = d.kind === 'wfname' && w;
    return `<h2>${ed ? 'Edit workflow' : 'New workflow'}</h2><p>A workflow holds its own agents, chats and phases. Agents only see and message agents in the same workflow.</p>
    <label>Name<input data-f="name" value="${ed ? esc(w.name) : ''}" placeholder="For example: Add OAuth login" style="background:var(--surface);border:1px solid var(--line-2);border-radius:6px;padding:4px 8px;font-size:12px"></label>
    ${huesHTML(ed ? w : null)}
    <div class="flds"><span class="muted" style="font-size:12px">Extra folders</span><div id="dirlist">${dirsHTML(d)}</div>
      <div class="row"><button data-act="dirpick">${I('folder')}Choose folders…</button><input data-dirin class="mono" placeholder="or type a path, e.g. ~/projects/shared-lib" style="flex:1;min-width:0;background:var(--surface);border:1px solid var(--line-2);border-radius:6px;padding:4px 8px;font-size:12px"><button data-act="diradd">Add</button></div></div>
    <p>Agents work in this repo and can also read these folders, like <span class="mono">/add-dir</span> (passed as <span class="mono">--add-dir</span>). ${ed ? 'Agents already running keep the folders they started with.' : ''}</p>${err}<div class="acts">${ed ? '<button class="danger" data-act="wfdel" style="margin-right:auto">Delete workflow</button>' : ''}<button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">${ed ? 'Save' : 'Create workflow'}</button></div>`; }
  if (d.kind === 'rename') { const a = A(d.id); return `<h2>Rename ${esc(a.id)}</h2><p>Changes the name shown on its chat and its box. The agent itself isn't told.</p>
    <label>Name<input data-f="title" value="${esc(a.title)}" maxlength="80" style="background:var(--surface);border:1px solid var(--line-2);border-radius:6px;padding:4px 8px;font-size:12px"></label>${err}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">Rename</button></div>`; }
  if (d.kind === 'sub') { const p = A(d.id); return `<h2>New sub-agent of ${esc(p.id)}</h2><p>Forks ${esc(p.id)}'s session into a new process, so it starts with everything ${esc(p.id)} knows. Each of its turn results goes back to ${esc(p.id)} as a message.</p>
    <label>Task<textarea rows="4" data-f="task" placeholder="What should the sub-agent do?"></textarea></label>${models(p.model)}${err}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">Start the sub-agent</button></div>`; }
  const others = Object.values(S.agents).filter((o) => owned(o) && inWf(o) && o.id !== d.id).sort(byAge);
  return `<h2>Connect ${esc(d.id)} to another agent</h2><p>${esc(d.id)} gets your message with the other agent's name and reaches it with the send_to tool.</p>
    ${others.length ? `<label>Agent<select data-f="to">${others.map((o) => `<option value="${o.id}">${esc(o.id)}: ${esc(o.title)}</option>`).join('')}</select></label><label>Message<textarea rows="3" data-f="text" placeholder="What should they work out together?"></textarea></label>` : '<p>No other agents to connect to.</p>'}
    ${err}<div class="acts"><button data-act="dlgx">Cancel</button>${others.length ? `<button class="pri" data-act="dlgok">Send to ${esc(d.id)}</button>` : ''}</div>`;
}
// The workflow dialog's folder list lives in UI.dlg.dirs until Save; only the list re-renders so typed text stays.
const dirsHTML = (d) => d.dirs.length ? `<ul class="dlist">${d.dirs.map((x, i) => `<li><span class="mono ell" title="${esc(x)}">${esc(x)}</span><button class="ghost" data-act="dirdel" data-i="${i}" aria-label="Remove ${esc(x)}">×</button></li>`).join('')}</ul>` : '<p class="faint" style="margin:4px 0">None yet: agents only see this repo.</p>';
function addDirs(list) { const d = UI.dlg; for (const x of list) if (x && !d.dirs.includes(x)) d.dirs.push(x); $('#dirlist').innerHTML = dirsHTML(d); }
async function pickDirs(btn) {
  btn.disabled = true; btn.lastChild.textContent = 'Waiting for the folder dialog…';
  try { const r = await post('/api/pick-folders', {}); addDirs(r.dirs || []); }
  catch (e) { const el = $('#dlg .err') || $('#dlg .acts').insertAdjacentElement('beforebegin', document.createElement('div')); el.className = 'err'; el.textContent = e.message; }
  finally { btn.disabled = false; btn.lastChild.textContent = 'Choose folders…'; }
}
function openDlg(d) { UI.dlg = d; $('#dlg').innerHTML = `<div class="scrim" data-act="dlgx"><div class="dlg${d.kind === 'arrange' ? ' wide' : ''}" role="dialog" aria-modal="true">${dlgHTML(d)}</div></div>`; const t = $('#dlg input, #dlg textarea'); if (t) t.focus(); }
function closeDlg() { UI.dlg = null; $('#dlg').innerHTML = ''; }
// Back to the template list the edit dialog came from, refreshed; else closed.
function tplBack() { const b = UI.dlg && UI.dlg.back; if (b) { delete b.del; delete b.err; openDlg(b); } else closeDlg(); }
async function post(url, data, method = 'POST') {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
async function dlgOk() {
  const d = UI.dlg, f = {};
  if (d.confirm || d.del || d.kind === 'arrange' || d.kind === 'tpls') return; // deleting needs the button, not Ctrl+Enter; arranging has nothing to submit
  document.querySelectorAll('#dlg [data-f]').forEach((x) => (f[x.dataset.f] = x.value.trim()));
  const hue = $('#dlg input[name=wfhue]:checked'); if (hue) f.hue = +hue.value;
  const scope = $('#dlg input[name=tplscope]:checked'); if (scope) f.wf = scope.value || null;
  if (d.dirs) { const typed = $('#dlg [data-dirin]'); if (typed && typed.value.trim()) addDirs([typed.value.trim()]); f.dirs = d.dirs; }
  try {
    if (d.kind === 'task') { await taskSave(d.root, { op: 'put', i: d.i, label: d.label, task: taskFromDlg(d) }); closeDlg(); }
    else if (d.kind === 'editor') { await post('/api/editor', { editor: f.editor }); closeDlg(); }
    else if (d.kind === 'wf') { if (!f.name) throw new Error('Write a name first.'); const w = await post('/api/workflows', f); closeDlg(); switchWf(w.id); }
    else if (d.kind === 'wfname') { if (!f.name) throw new Error('Write a name first.'); await post(`/api/workflows/${UI.wf}`, f); closeDlg(); }
    else if (d.kind === 'tpl') { if (!f.name) throw new Error('Write a name first.'); await post(d.id ? `/api/templates/${d.id}` : '/api/templates', d.id ? f : { ...f, visual: d.src }); tplBack(); }
    else if (d.kind === 'rename') { if (!f.title) throw new Error('Write a name first.'); await post(`/api/agents/${d.id}/rename`, f); closeDlg(); }
    else if (d.kind === 'sub') { if (!f.task) throw new Error('Write a task first.'); const r = await post(`/api/agents/${d.id}/sub`, f); closeDlg(); openChat(r.id); }
    else { if (!f.text) throw new Error('Write a message first.'); await post(`/api/agents/${d.id}/connect`, f); closeDlg(); openChat(d.id); }
  } catch (e) { const el = $('#dlg .err') || $('#dlg .acts').insertAdjacentElement('beforebegin', document.createElement('div')); el.className = 'err'; el.textContent = e.message; }
}
function openNew() {
  // Preselect the model of the agent started most recently, in any workflow.
  const last = Object.values(S.agents).filter((a) => a.kind === 'top').sort(byAge).pop();
  UI.newChat ||= { model: last ? last.model : S.defaultModel };
  render(true);
  requestAnimationFrame(() => { const c = $('[data-col="new"]'); if (!c) return; c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); flash(c); c.querySelector('textarea').focus(); });
}
async function startNew() {
  const task = (UI.drafts.new || '').trim(), atts = UI.atts.new || [];
  if (!task) { UI.newChat.err = 'Write a task first.'; return render(true); }
  try { const r = await post('/api/agents', { task, model: UI.newChat.model, wf: UI.wf, images: atts.map(({ type, data }) => ({ type, data })), templates: tplsFor('new') }); UI.newChat = null; delete UI.drafts.new; delete UI.atts.new; delete UI.tpl.new; openChat(r.id, true); }
  catch (e) { UI.newChat.err = e.message; render(true); }
}
async function send(id) {
  if (id === 'new') return startNew();
  const text = (UI.drafts[id] || '').trim(), atts = UI.atts[id] || [];
  if (!text && !atts.length) return;
  toEnd(id); // what you send, and the reply, show at the bottom even if you had scrolled up
  try { await post(`/api/agents/${id}/send`, { text, images: atts.map(({ type, data }) => ({ type, data })), templates: tplsFor(id) }); delete UI.drafts[id]; delete UI.atts[id]; delete UI.tpl[id]; delete UI.hist[id]; render(true); toEnd(id); }
  catch (e) { alert(e.message); }
}
// Images to send with the next message: pasted, dropped on the composer or picked with "Attach image". Same types and size the API takes.
const IMG_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
function attach(id, files) {
  const imgs = [...files].filter((f) => f.type.startsWith('image/'));
  if (!imgs.length) return alert('Only images can be attached: PNG, JPEG, GIF or WebP.');
  const bad = imgs.find((f) => !IMG_TYPES.includes(f.type)), big = imgs.find((f) => f.size > 5 * 1024 * 1024);
  if (bad) return alert(`${bad.name || 'This image'} is ${bad.type}; attach a PNG, JPEG, GIF or WebP image.`);
  if (big) return alert(`${big.name || 'This image'} is over 5 MB; attach a smaller one.`);
  for (const f of imgs) {
    const r = new FileReader();
    r.onload = () => { (UI.atts[id] ||= []).push({ type: f.type, url: r.result, data: r.result.slice(r.result.indexOf(',') + 1) }); render(true); };
    r.readAsDataURL(f);
  }
}
function pickImages(id) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = IMG_TYPES.join(','); i.multiple = true;
  i.onchange = () => attach(id, i.files);
  i.click();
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
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  if (b.classList.contains('scrim') && e.target !== b) return; // clicks inside the dialog
  const id = b.dataset.id;
  switch (b.dataset.act) {
    case 'open': return openChat(id);
    case 'permit': b.disabled = true; return post(`/api/agents/${id}/permit`, { rid: b.dataset.rid, allow: !!b.dataset.allow, always: !!b.dataset.always }).catch((er) => { b.disabled = false; alert(er.message); });
    case 'arch': if (UI.arch[id]) delete UI.arch[id]; else UI.arch[id] = true; store.set('lookout.arch', UI.arch); return render(true);
    case 'showarch': UI.showArch = !UI.showArch; store.set('lookout.showArch', UI.showArch); return render(true);
    case 'varch': if (UI.varch[id]) delete UI.varch[id]; else UI.varch[id] = true; store.set('lookout.varch', UI.varch); return render(true);
    case 'showvarch': UI.showVArch = !UI.showVArch; store.set('lookout.showVArch', UI.showVArch); return render(true);
    case 'showdarch': UI.showDArch = !UI.showDArch; store.set('lookout.showDArch', UI.showDArch); return render(true);
    case 'use': UI.use[id] = !UI.use[id]; return render(true);
    case 'close': if (id === 'new') { UI.newChat = null; delete UI.drafts.new; delete UI.atts.new; return render(true); } setChats(curChats().filter((x) => x !== id)); return render(true);
    case 'wf': return switchWf(id);
    case 'wfnew': return openDlg({ kind: 'wf', dirs: [] });
    case 'wfdel': UI.dlg.confirm = true; return openDlg(UI.dlg);
    case 'wfdelno': UI.dlg.confirm = false; return openDlg(UI.dlg);
    case 'wfdelok': return post(`/api/workflows/${UI.wf}`, {}, 'DELETE').then(closeDlg, (er) => { UI.dlg.err = er.message; openDlg(UI.dlg); });
    case 'wfrename': { const w = S.workflows.find((x) => x.id === UI.wf); return openDlg({ kind: 'wfname', dirs: [...((w && w.dirs) || [])] }); }
    case 'dirpick': return pickDirs(b);
    case 'diradd': { const i = $('#dlg [data-dirin]'); addDirs([i.value.trim()]); i.value = ''; return i.focus(); }
    case 'dirdel': UI.dlg.dirs.splice(+b.dataset.i, 1); $('#dirlist').innerHTML = dirsHTML(UI.dlg); return;
    case 'jump': e.stopPropagation(); return jump(id);
    case 'phase': setWf({ phase: +b.dataset.i }); render(true); return phasesPaint();
    case 'new': return openNew();
    case 'rename': return openDlg({ kind: 'rename', id });
    case 'sub': return openDlg({ kind: 'sub', id });
    case 'connect': return openDlg({ kind: 'connect', id });
    case 'dlgx': return closeDlg();
    case 'dlgok': return dlgOk();
    case 'send': return send(id);
    case 'slash': return pickSlash(id, +b.dataset.n);
    case 'at': return pickAt(id, +b.dataset.n);
    case 'attach': return pickImages(id);
    case 'attx': UI.atts[id].splice(+b.dataset.n, 1); return render(true);
    case 'tplx': UI.tpl[id] = tplsFor(id); UI.tpl[id].splice(+b.dataset.n, 1); return render(true);
    case 'tpls': return openDlg({ kind: 'tpls', for: id });
    case 'tplsave': return openDlg({ kind: 'tpl', src: id });
    case 'tplview': return openVisual(id);
    case 'tpledit': return openDlg({ kind: 'tpl', id, back: UI.dlg });
    case 'tpldel': UI.dlg.del = id; return openDlg(UI.dlg);
    case 'tpldelno': delete UI.dlg.del; return openDlg(UI.dlg);
    case 'tpldelok': return post(`/api/templates/${id}`, {}, 'DELETE').then(() => { delete UI.dlg.del; openDlg(UI.dlg); }, (er) => { UI.dlg.err = er.message; openDlg(UI.dlg); });
    case 'tpluse': { const f = UI.dlg.for; UI.tpl[f] = [...tplsFor(f), id]; closeDlg(); render(true); return requestAnimationFrame(() => { const t = $(`[data-draft="${CSS.escape(f)}"]`); if (t) t.focus({ preventScroll: true }); }); }
    case 'dlgback': return tplBack();
    case 'ccoll': return ccToggle('c', +b.dataset.i);
    case 'rcoll': return ccToggle('r', +b.dataset.i);
    case 'bcoll': { const k = b.closest('[data-blk]').dataset.blk; if (UI.coll[k]) delete UI.coll[k]; else UI.coll[k] = true; store.set('lookout.coll', UI.coll); saveScroll(); collPaint(); return restoreScroll(); }
    case 'vopen': return openVisual(id);
    case 'graph': return graphOpen(id);
    case 'trun': { const k = `${b.dataset.root}\n${b.dataset.label}`; TK.open[k] = true; return post('/api/tasks/run', { wf: UI.wf, root: b.dataset.root, label: b.dataset.label }).then((r) => { S.runs[k] = r; convScroll[`task:${k}`] = 'end'; render(); }, (er) => alert(er.message)); }
    case 'tstop': return post('/api/tasks/stop', { root: b.dataset.root, label: b.dataset.label }).catch((er) => alert(er.message));
    case 'tout': if (TK.open[id]) delete TK.open[id]; else { TK.open[id] = true; convScroll[`task:${id}`] = 'end'; } return render();
    case 'treload': return tasksLoad();
    case 'tedmode': TK.edit = !TK.edit; return render();
    case 'tadd': return openDlg({ kind: 'task', root: b.dataset.root, i: null, raw: { label: '', type: 'shell', command: '', problemMatcher: [] } });
    case 'tedit': { const t = taskOf(b.dataset.root, b.dataset.ti); return t && openDlg({ kind: 'task', root: b.dataset.root, i: t.i, label: t.label, raw: t.raw, plat: t.plat }); }
    case 'tmove': { const t = taskOf(b.dataset.root, b.dataset.ti); return t && taskSave(b.dataset.root, { op: 'move', i: t.i, label: t.label, to: +b.dataset.to }).catch((er) => alert(er.message)); }
    case 'tdel': UI.dlg.del = true; return openDlg(UI.dlg);
    case 'tdelno': delete UI.dlg.del; return openDlg(UI.dlg);
    case 'tdelok': { const d = UI.dlg; return taskSave(d.root, { op: 'del', i: d.i, label: d.label }).then(closeDlg, (er) => { delete d.del; d.err = er.message; openDlg(d); }); }
    case 'gsel': return graphSel(b.closest('[data-blk]').dataset.blk, id);
    case 'gdiff': return graphDiff(b.closest('[data-blk]').dataset.blk, id);
    case 'fx': return fxClick(id, !!b.dataset.dir);
    case 'fav': return favToggle(id, b.dataset.t, b.dataset.name);
    case 'favgo': return b.dataset.t === 'chat' ? openChat(id) : b.dataset.t === 'dir' ? fxReveal(id.slice(3)) : openVisual(id);
    case 'fxrefresh': return Object.keys(FX.dirs).forEach(fxLoad);
    case 'fxcollapse': FX.open = {}; store.set('lookout.fx', FX.open); return filesPaint(true);
    case 'grefresh': return graphLoad(b.closest('[data-blk]').dataset.blk);
    case 'gmore': { const k = b.closest('[data-blk]').dataset.blk; gst(k).n += 300; return graphLoad(k); }
    case 'gdup': return graphDup(b.closest('[data-blk]').dataset.blk);
    case 'vimg': if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); return openVisual(id); // modified clicks still open a tab
    case 'plink': if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); return openVisual(id);
    case 'pcopy': return navigator.clipboard.writeText(b.dataset.path).then(() => { b.classList.add('done'); b.title = 'Copied'; setTimeout(() => { b.classList.remove('done'); b.title = 'Copy the full path'; }, 1200); });
    case 'vwin': return popVisual(id);
    case 'vclose': return closeVisual();
    case 'vblock': if (b.dataset.move) closeVisual(); return fileBlock(id);
    case 'fbclose': delete UI.fbh[id]; store.set('lookout.fbh', UI.fbh); return setLayout(UI.lay.filter((p) => p.id !== id));
    case 'bclose': delete UI.fbh[id]; store.set('lookout.fbh', UI.fbh); return setLayout(UI.lay.filter((p) => p.id !== id));
    case 'arrange': return openDlg({ kind: 'arrange', what: b.dataset.what });
    case 'arrdel': setLayout(UI.lay.filter((p) => p.id !== id)); return openDlg(UI.dlg);
    case 'arradd': setLayout([...UI.lay, { id, col: 0 }]); collPaint(); return openDlg(UI.dlg);
    case 'arrrowadd': addRow(); return openDlg(UI.dlg);
    case 'arrrowdel': delRow(+b.dataset.i); return openDlg(UI.dlg);
    case 'arrcoladd': addCol(+b.dataset.i); return openDlg(UI.dlg);
    case 'arrcoldel': delCol(+b.dataset.i); return openDlg(UI.dlg);
    case 'pin': if (UI.pins[id]) delete UI.pins[id]; else UI.pins[id] = true; store.set('lookout.pins', UI.pins); return render(true);
    case 'arrgo': { // a card in Arrange: close it and go to that chat (its message box focused) or block
      const chat = !!b.closest('.arrg'); closeDlg();
      if (chat) { openChat(id); return requestAnimationFrame(() => { const t = $(`[data-draft="${CSS.escape(id)}"]`); if (t) t.focus({ preventScroll: true }); }); }
      const k = $(`#live [data-blk="${CSS.escape(id)}"]`); if (k) { k.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(k); }
      return;
    }
    case 'lc': return setLayout(UI.lay, [+b.dataset.n]);
    case 'cgrp': if (UI.cColl[id]) delete UI.cColl[id]; else UI.cColl[id] = 1; store.set('lookout.cColl', UI.cColl); return render(true);
    case 'call': { const c = !chgAllColl(); for (const k of CHG.keys) if (c) UI.cColl[k] = 1; else delete UI.cColl[k]; store.set('lookout.cColl', UI.cColl); return render(true); }
    case 'vedit': return post('/api/edit', { file: b.dataset.file }).then(() => { $('#vft').textContent = `Opened in ${S.editor.split(/\s/)[0]}`; }, (e) => { $('#vft').textContent = e.message; });
    case 'veditor': return openDlg({ kind: 'editor' });
    case 'seg': UI[b.dataset.k] = +b.dataset.n; store.set(`lookout.${b.dataset.k}`, UI[b.dataset.k]); return render(true);
    case 'theme': { const r = document.documentElement, dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; r.dataset.theme = dark ? 'light' : 'dark'; return; }
  }
});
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
    && (e.key === 'ArrowUp' ? !tx.value.slice(0, tx.selectionStart).includes('\n') : !tx.value.slice(tx.selectionEnd).includes('\n')) && histStep(tx, e.key === 'ArrowUp')) return e.preventDefault();
  // As in the terminal: Enter sends a chat message, Shift+Enter starts a new line.
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.dataset.draft) { e.preventDefault(); return send(e.target.dataset.draft); }
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && UI.dlg) return dlgOk();
  // Esc in a busy agent's composer stops its turn; the agent keeps its session.
  if (e.key === 'Escape' && !UI.dlg && e.target.dataset.draft && e.target.dataset.draft !== 'new') { const a = A(e.target.dataset.draft); if (a && running(a) && a.status === 'working') return post(`/api/agents/${a.id}/interrupt`, {}).catch((er) => alert(er.message)); }
  if (e.key === 'Escape' && !UI.dlg && !$('#vf').hidden && !e.target.dataset.draft && e.target.id !== 'fq') return closeVisual();
  if (e.key === 'Enter' && UI.dlg && (UI.dlg.kind === 'rename' || UI.dlg.kind === 'tpl') && e.target.tagName === 'INPUT') { e.preventDefault(); return dlgOk(); }
  if (e.key === 'Enter' && e.target.dataset.dirin !== undefined) { e.preventDefault(); return $('#dlg [data-act="diradd"]').click(); }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.fbox')) { e.preventDefault(); openChat(e.target.dataset.id); }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && e.target.matches('.csplit')) { e.preventDefault(); const r = +e.target.dataset.r; moveSplit(r, +e.target.dataset.i, e.key === 'ArrowRight' ? 40 : -40, colPx(r)); colWidths(r, UI.lw[wKey(r)], true); }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.target.matches('.chgrip')) { e.preventDefault(); setChatH(UI.chatH + (e.key === 'ArrowDown' ? 40 : -40), true); }
});
document.addEventListener('mousedown', (e) => { if (e.target.closest && e.target.closest('.slr')) e.preventDefault(); }); // the message box keeps focus
document.addEventListener('change', (e) => { if (e.target.dataset.grepo) return graphRepo(e.target.dataset.grepo, e.target.value); if (e.target.dataset.newmodel !== undefined) UI.newChat.model = e.target.value; if (e.target.id === 'lcn' && e.target.value !== '') { const n = Math.min(6, Math.max(1, Math.round(+e.target.value) || 1)); setLayout(UI.lay, [n]); } });
// Drag a block by its grip; dropping over another block puts it above that block, anywhere else in a column puts it last.
let dragBlk = null, dragChat = null, paintLater = false;
// Put chat id just before (or after) chat at; the order is the workflow's openChats.
function moveChat(id, at, after) {
  const l = curChats().filter((x) => inWf(A(x)) && x !== id);
  l.splice(l.indexOf(at) + (after ? 1 : 0), 0, id);
  setChats(l); render(true);
}
document.addEventListener('dragstart', (e) => {
  const cg = e.target.closest && e.target.closest('[data-cgrip]');
  if (cg) {
    dragChat = cg.dataset.cgrip; const c = cg.closest('.chcol');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragChat); e.dataTransfer.setDragImage(c, 20, 20);
    return requestAnimationFrame(() => c.classList.add('ph'));
  }
  const g = e.target.closest && e.target.closest('.bgrip'); if (!g) return;
  const b = g.closest('[data-blk]'); dragBlk = b.dataset.blk;
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragBlk); e.dataTransfer.setDragImage(b, 20, 20);
  requestAnimationFrame(() => b.classList.add('dragging'));
});
// As in editor tabs: the slot follows the pointer live, and the other chats slide aside to make room for it.
function slideChats(move) {
  const cols = [...document.querySelectorAll('#chats .chcol')], before = new Map(cols.map((c) => [c, c.getBoundingClientRect()]));
  move();
  for (const c of cols) {
    const a = before.get(c), b = c.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
    if (!dx && !dy) continue;
    c.classList.remove('slide'); c.style.transform = `translate(${dx}px,${dy}px)`; void c.offsetWidth;
    c.classList.add('slide'); c.style.transform = '';
    // While it slides it still sits under the pointer; ignore it until it lands or the slot would swap straight back.
    c.dataset.sliding = 1; clearTimeout(c.slideT); c.slideT = setTimeout(() => delete c.dataset.sliding, 160);
  }
}
document.addEventListener('dragover', (e) => {
  if (!dragChat || !e.target.closest || !e.target.closest('#chats')) return;
  e.preventDefault();
  const ph = document.querySelector(`#chats .chcol[data-col="${CSS.escape(dragChat)}"]`), c = e.target.closest('.chcol');
  if (!ph || !c || c === ph || c.dataset.sliding) return;
  const after = ph.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING;
  slideChats(() => c.parentNode.insertBefore(ph, after ? c.nextSibling : c));
});
document.addEventListener('drop', (e) => {
  if (!dragChat || !e.target.closest || !e.target.closest('#chats')) return;
  e.preventDefault();
  const l = [...document.querySelectorAll('#chats .chcol')].map((c) => c.dataset.col);
  dragChat = null; paintLater = false;
  setChats(l); render(true);
});
document.addEventListener('dragend', () => {
  if (!dragChat) return;
  dragChat = null; paintLater = false; render(true); // dropped outside the chats: back to the saved order
});
document.addEventListener('dragover', (e) => {
  const c = dragBlk && e.target.closest && e.target.closest('.lcol'); if (!c) return;
  e.preventDefault();
  document.querySelectorAll('.lcol.over').forEach((x) => x !== c && x.classList.remove('over')); c.classList.add('over');
});
// Tasks in edit mode: drag one by its grip onto another task of the same folder to put it there.
let dragTask = null;
document.addEventListener('dragstart', (e) => {
  const g = e.target.closest && e.target.closest('.tgrip'); if (!g) return;
  const r = g.closest('.trow'); dragTask = { root: r.dataset.root, i: +r.dataset.ti };
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', taskOf(dragTask.root, dragTask.i).label); e.dataTransfer.setDragImage(r, 20, 20);
});
const taskDrop = (e) => { const r = dragTask && e.target.closest && e.target.closest('.trow'); return r && r.dataset.root === dragTask.root && +r.dataset.ti !== dragTask.i ? r : null; };
document.addEventListener('dragover', (e) => {
  if (!dragTask) return;
  const r = taskDrop(e); document.querySelectorAll('.trow.over').forEach((x) => x !== r && x.classList.remove('over'));
  if (r) { e.preventDefault(); r.classList.add('over'); }
});
document.addEventListener('drop', (e) => {
  const r = taskDrop(e); if (!r) return;
  e.preventDefault(); const { root, i } = dragTask;
  taskSave(root, { op: 'move', i, label: taskOf(root, i).label, to: +r.dataset.ti }).catch((er) => alert(er.message));
});
document.addEventListener('dragend', () => { if (!dragTask) return; dragTask = null; document.querySelectorAll('.trow.over').forEach((x) => x.classList.remove('over')); render(); });
// Images pasted into a message box or dropped anywhere on its chat are attached to that message.
document.addEventListener('paste', (e) => {
  const id = e.target.dataset && e.target.dataset.draft, files = e.clipboardData && e.clipboardData.files;
  if (!id || !files || ![...files].some((f) => f.type.startsWith('image/'))) return;
  e.preventDefault(); attach(id, files);
});
// An image in a chat can be dragged onto any message box to attach it there too.
let dragImg = null, dragRef = null;
// A row from Files, Docs, Visual or Favourites, or a file link in a chat, dropped on a chat puts its "@" mention at the caret.
document.addEventListener('dragstart', (e) => { const r = e.target.closest && e.target.closest('[data-ref]'); if (r) { dragRef = r.dataset.ref; e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('text/plain', mentionOf(dragRef)); } });
function insertRef(id, file) {
  const t = document.querySelector(`[data-draft="${CSS.escape(id)}"]`), d = UI.drafts[id] || '', at = t ? t.selectionStart : d.length;
  const m = (at && !/\s/.test(d[at - 1]) ? ' ' : '') + mentionOf(file) + (/^\s/.test(d.slice(at)) ? '' : ' ');
  UI.drafts[id] = d.slice(0, at) + m + d.slice(at);
  render(true);
  const n = document.querySelector(`[data-draft="${CSS.escape(id)}"]`); if (n) { n.focus({ preventScroll: true }); n.setSelectionRange(at + m.length, at + m.length); }
}
document.addEventListener('dragstart', (e) => { const t = e.target.closest && e.target.closest('a.thumb[data-id]'); if (t) { dragImg = t.dataset.id.slice(4); e.dataTransfer.effectAllowed = 'copy'; } });
document.addEventListener('dragend', () => { dragImg = dragRef = null; document.querySelectorAll('.fcomp.drop').forEach((x) => x.classList.remove('drop')); });
async function attachSent(id, name) {
  try { const r = await fetch(`/images/${encodeURIComponent(name)}`); if (!r.ok) throw new Error(r.status); attach(id, [await r.blob()]); }
  catch { alert('That image could not be loaded; attach it again from your files.'); }
}
// Anywhere on a chat counts as its message box; the box lights up to show where it lands.
const dropComp = (t) => t.closest && (t.closest('[data-comp]') || t.closest('.chcol')?.querySelector('[data-comp]'));
const dropZone = (t) => t.closest && (t.closest('.chcol') || t.closest('[data-comp]'));
const fileDrag = (e) => !dragBlk && !dragChat && (dragImg || dragRef || (e.dataTransfer && [...e.dataTransfer.types].includes('Files')));
document.addEventListener('dragover', (e) => {
  if (!fileDrag(e)) return;
  e.preventDefault(); // also keeps a file dropped elsewhere from replacing the page
  const c = dropComp(e.target);
  e.dataTransfer.dropEffect = c ? 'copy' : 'none';
  document.querySelectorAll('.fcomp.drop').forEach((x) => x !== c && x.classList.remove('drop')); if (c) c.classList.add('drop');
});
document.addEventListener('dragleave', (e) => { const z = dropZone(e.target); if (z && !z.contains(e.relatedTarget)) dropComp(e.target)?.classList.remove('drop'); });
document.addEventListener('drop', (e) => {
  if (!fileDrag(e)) return;
  e.preventDefault();
  const c = dropComp(e.target);
  document.querySelectorAll('.fcomp.drop').forEach((x) => x.classList.remove('drop'));
  if (c) dragRef ? insertRef(c.dataset.comp, dragRef) : dragImg ? attachSent(c.dataset.comp, dragImg) : attach(c.dataset.comp, e.dataTransfer.files);
});
document.addEventListener('drop', (e) => {
  const c = dragBlk && e.target.closest && e.target.closest('.lcol'); if (!c) return;
  e.preventDefault();
  const over = e.target.closest('[data-blk]'), before = over && over.dataset.blk !== dragBlk ? over.dataset.blk : null;
  if (UI.cc.c.includes(+c.dataset.lcol)) ccSet({ ...UI.cc, c: UI.cc.c.filter((x) => x !== +c.dataset.lcol) }); // dropped on a folded column: it unfolds to show the block
  moveBlock(dragBlk, +c.dataset.lcol, over && !before ? UI.lay[UI.lay.findIndex((p) => p.id === dragBlk) + 1]?.id || null : before);
});
document.addEventListener('dragend', () => { dragBlk = null; document.querySelectorAll('.lcol.over,.panel.dragging').forEach((x) => x.classList.remove('over', 'dragging')); });
// Arrange cards: the dragged card's slot follows the pointer; dropping saves the cards' order as the layout (blocks) or the open chats' order (chats).
let dragArr = null;
document.addEventListener('dragstart', (e) => {
  const c = e.target.closest && e.target.closest('[data-arr]'); if (!c) return;
  dragArr = c.dataset.arr;
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragArr);
  requestAnimationFrame(() => c.classList.add('ph'));
});
document.addEventListener('dragover', (e) => {
  const g = dragArr && e.target.closest && e.target.closest('.arrg'); if (!g) return;
  e.preventDefault();
  const ph = g.querySelector(`[data-arr="${CSS.escape(dragArr)}"]`), c = e.target.closest('[data-arr]');
  if (!ph || !c || c === ph) return;
  g.insertBefore(ph, ph.compareDocumentPosition(c) & Node.DOCUMENT_POSITION_FOLLOWING ? c.nextSibling : c);
});
document.addEventListener('dragover', (e) => {
  const col = dragArr && e.target.closest && e.target.closest('.arrcol'); if (!col) return;
  e.preventDefault();
  const ph = $(`[data-arr="${CSS.escape(dragArr)}"]`), next = [...col.querySelectorAll('[data-arr]')].find((x) => x !== ph && e.clientY < x.getBoundingClientRect().top + x.offsetHeight / 2) || null;
  if (next ? ph.nextElementSibling !== next : col.lastElementChild !== ph) col.insertBefore(ph, next);
});
document.addEventListener('drop', (e) => {
  if (!dragArr || !e.target.closest || !e.target.closest('.arrg')) return;
  e.preventDefault(); dragArr = null;
  setChats([...document.querySelectorAll('.arrg [data-arr]')].map((x) => x.dataset.arr)); render(true);
  openDlg(UI.dlg);
});
document.addEventListener('drop', (e) => {
  if (!dragArr || !e.target.closest || !e.target.closest('.arrcol')) return;
  e.preventDefault(); dragArr = null;
  const lay = [...document.querySelectorAll('.arrcol')].flatMap((c) => [...c.querySelectorAll('[data-arr]')].map((x) => ({ id: x.dataset.arr, col: +c.dataset.acol })));
  setLayout([...lay, ...UI.lay.filter((p) => !lay.some((q) => q.id === p.id))]);
  openDlg(UI.dlg);
});
// Arrange columns: drag a column's title onto another column to move it to that position.
let dragCol = null;
document.addEventListener('dragstart', (e) => {
  const g = e.target.closest && e.target.closest('[data-acolgrip]'); if (!g) return;
  dragCol = +g.dataset.acolgrip;
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', `col ${dragCol}`); e.dataTransfer.setDragImage(g.parentElement, 20, 20);
  requestAnimationFrame(() => g.parentElement.classList.add('ph'));
});
document.addEventListener('dragover', (e) => {
  if (dragCol === null) return;
  const col = e.target.closest && e.target.closest('.arrcol');
  document.querySelectorAll('.arrcol.over').forEach((x) => x !== col && x.classList.remove('over'));
  if (!col) return;
  e.preventDefault(); col.classList.toggle('over', +col.dataset.acol !== dragCol);
});
document.addEventListener('drop', (e) => {
  const col = dragCol !== null && e.target.closest && e.target.closest('.arrcol'); if (!col) return;
  e.preventDefault();
  const from = dragCol; dragCol = null;
  const r = col.getBoundingClientRect();
  if (+col.dataset.acol !== from) moveCol(from, +col.dataset.acol, e.clientX > r.left + r.width / 2);
  openDlg(UI.dlg);
});
document.addEventListener('dragend', () => { if (dragCol === null) return; dragCol = null; if (UI.dlg && UI.dlg.kind === 'arrange') openDlg(UI.dlg); });
// Arrange rows: drag a row's title onto another row to move it above that row, or below it in the row's lower half.
let dragRow = null;
document.addEventListener('dragstart', (e) => {
  const g = e.target.closest && e.target.closest('[data-arowgrip]'); if (!g) return;
  dragRow = +g.dataset.arowgrip;
  e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', `row ${dragRow}`); e.dataTransfer.setDragImage(g.closest('.arrrow'), 20, 20);
  requestAnimationFrame(() => g.closest('.arrrow').classList.add('ph'));
});
document.addEventListener('dragover', (e) => {
  if (dragRow === null) return;
  const row = e.target.closest && e.target.closest('.arrrow');
  document.querySelectorAll('.arrrow.over').forEach((x) => x !== row && x.classList.remove('over'));
  if (!row) return;
  e.preventDefault(); row.classList.toggle('over', +row.dataset.arow !== dragRow);
});
document.addEventListener('drop', (e) => {
  const row = dragRow !== null && e.target.closest && e.target.closest('.arrrow'); if (!row) return;
  e.preventDefault();
  const from = dragRow, r = row.getBoundingClientRect(); dragRow = null;
  if (+row.dataset.arow !== from) moveRow(from, +row.dataset.arow, e.clientY > r.top + r.height / 2);
  openDlg(UI.dlg);
});
document.addEventListener('dragend', () => { if (dragRow === null) return; dragRow = null; if (UI.dlg && UI.dlg.kind === 'arrange') openDlg(UI.dlg); });
document.addEventListener('dragend', () => { if (!dragArr) return; dragArr = null; if (UI.dlg && UI.dlg.kind === 'arrange') openDlg(UI.dlg); }); // dropped outside: back to the saved layout
document.addEventListener('dblclick', (e) => { if (e.target.matches('.chgrip')) setChatH(480, true); if (e.target.matches('.csplit')) colWidths(+e.target.dataset.r, null, true); });
// Drag listeners sit on the document because a re-render can replace the grip mid-drag.
document.addEventListener('pointerdown', (e) => {
  if (!e.target.matches('.chgrip') || e.button !== 0) return;
  e.preventDefault();
  const y0 = e.clientY, h0 = UI.chatH;
  document.body.style.cursor = 'ns-resize'; document.body.classList.add('dragging'); e.target.classList.add('drag');
  const move = (m) => setChatH(h0 + m.clientY - y0);
  const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); document.body.style.cursor = ''; document.body.classList.remove('dragging'); const g = $('#chats .chgrip'); if (g) g.classList.remove('drag'); setChatH(UI.chatH, true); };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up, { once: true }); document.addEventListener('pointercancel', up, { once: true });
});
document.addEventListener('pointerdown', (e) => {
  if (!e.target.matches('.csplit') || e.button !== 0) return;
  e.preventDefault();
  const g = e.target, r = +g.dataset.r, i = +g.dataset.i, x0 = e.clientX, px = colPx(r);
  document.body.style.cursor = 'ew-resize'; document.body.classList.add('dragging'); g.classList.add('drag');
  const move = (m) => moveSplit(r, i, m.clientX - x0, px);
  const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); document.body.style.cursor = ''; document.body.classList.remove('dragging'); g.classList.remove('drag'); colWidths(r, UI.lw[wKey(r)], true); };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up, { once: true }); document.addEventListener('pointercancel', up, { once: true });
});
document.addEventListener('pointerdown', (e) => {
  const hd = e.target.closest('#vf > header');
  if (!hd || e.target.closest('button') || e.button !== 0) return;
  e.preventDefault();
  const p = $('#vf'), x0 = e.clientX - p.offsetLeft, y0 = e.clientY - p.offsetTop;
  p.classList.add('drag'); document.body.classList.add('dragging');
  const move = (m) => { p.style.left = `${Math.max(8, Math.min(m.clientX - x0, innerWidth - p.offsetWidth - 8))}px`; p.style.top = `${Math.max(8, Math.min(m.clientY - y0, innerHeight - p.offsetHeight - 8))}px`; };
  const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); p.classList.remove('drag'); document.body.classList.remove('dragging'); VF.x = p.offsetLeft; VF.y = p.offsetTop; store.set('lookout.vf', VF); };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up, { once: true }); document.addEventListener('pointercancel', up, { once: true });
});
setChatH(UI.chatH);
graphSections(); layoutPaint(); collPaint();

/* ---------- server state over SSE ---------- */
function apply(p) {
  if (p.t === 'snapshot') { S = { agents: {}, links: p.links, workflows: p.workflows, visuals: p.visuals || [], docs: p.docs || [], templates: p.templates || [], repos: p.repos || [], changes: p.changes || [], runs: Object.fromEntries((p.runs || []).map((r) => [r.id, r])), repo: p.repo || '', editor: p.editor || '', commands: p.commands || [], models: p.models, defaultModel: p.defaultModel, store: p.store }; for (const a of p.agents) S.agents[a.id] = a; }
  else if (p.t === 'agent') S.agents[p.a.id] = { ...p.a, items: (S.agents[p.a.id] || {}).items || [] };
  else if (p.t === 'item') { const a = S.agents[p.id]; if (a) a.items[p.i] = p.item; }
  else if (p.t === 'items') { const a = S.agents[p.id]; if (a) a.items = p.items; }
  else if (p.t === 'links') S.links = p.links;
  else if (p.t === 'workflows') S.workflows = p.workflows;
  else if (p.t === 'visuals') S.visuals = p.visuals;
  else if (p.t === 'commands') S.commands = p.commands;
  else if (p.t === 'docs') S.docs = p.docs;
  else if (p.t === 'templates') S.templates = p.templates;
  else if (p.t === 'repos') S.repos = p.repos;
  else if (p.t === 'changes') S.changes = p.changes;
  else if (p.t === 'editor') S.editor = p.editor;
  else if (p.t === 'run') S.runs[p.run.id] = p.run;
  else if (p.t === 'runout') { const r = S.runs[p.id]; if (r) r.out = (r.out + p.s).slice(-200000); }
  // Fall back to the first workflow when the remembered one is gone (deleted, or another store).
  if (S.workflows.length && !S.workflows.some((w) => w.id === UI.wf)) { UI.wf = [...S.workflows].sort(byAge)[0].id; store.set('lookout.wf', UI.wf); wfLook(); }
  if (p.t === 'snapshot' || p.t === 'repos') graphLoad(); // an agent worked in a repo: it may have committed; after the workflow is known, its repos are
  if ((p.t === 'snapshot' || p.t === 'templates') && UI.dlg && UI.dlg.kind === 'tpls') openDlg(UI.dlg); // the list follows saves, edits and deletes
  if (p.t === 'snapshot' || p.t === 'workflows') phasesPaint(); // the phase lives in the workflow
  if (p.t === 'snapshot') { fileSections(); layoutPaint(); collPaint(); }
}
if (typeof EventSource !== 'undefined') {
  const es = new EventSource('/events');
  es.onopen = () => { live = true; render(); };
  es.onerror = () => { live = false; render(); };
  es.onmessage = (m) => { live = true; apply(JSON.parse(m.data)); render(); };
}
render(true); phasesPaint();
window.__flossBooted = true; // the UI check waits for this: every script above ran
