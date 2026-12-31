import { nb } from '../agents.js';
import { tchipsHTML } from './composer.js';
import { wfDirs } from './repos.js';
import { S } from '../state.js';
import { I, esc, since } from '../util.js';

/* ---------- chats ---------- */
// Agent text is Markdown. Rendered with marked, then sanitized (it is model output); cached because chats re-render often.
export const mdCache = new Map();
export function md(t) {
  t = String(t ?? '');
  if (!window.marked || !window.DOMPurify) return `<p>${esc(t)}</p>`;
  const k = wfDirs().join('\n') + '\0' + t; // links depend on the workflow's folders
  if (!mdCache.has(k)) { if (mdCache.size > 2000) mdCache.clear(); mdCache.set(k, pathLinks(DOMPurify.sanitize(marked.parse(t, { gfm: true, breaks: true })))); }
  return `<div class="md">${mdCache.get(k)}</div>`;
}
// A file path as an agent or a person writes it ("~/x", "/abs/x", "./x", "src/x", each maybe with ":line"), as a full path and
// the line part; relative paths are from the repo, where agents run.
export function resolvePath(raw) {
  const home = (S.repo || '').match(/^\/(?:Users|home)\/[^/]+/), [, p, line = ''] = raw.match(/^(.*?)((?::\d+(?:-\d+)?)?)$/);
  const abs = p.startsWith('/') ? p : p.startsWith('~/') ? home && home[0] + p.slice(1) : S.repo && `${S.repo}/${p}`;
  if (!abs) return null;
  return { full: abs.split('/').reduce((a, x) => (x === '..' ? a.pop() : x && x !== '.' && a.push(x), a), []).join('/').replace(/^/, '/'), line, home: home && home[0] };
}
// Absolute paths outside the workflow's folders count only under a real top-level folder, so routes like /api/x stay code.
const SYS = /^\/(?:Users|home|tmp|private|var|opt|etc|usr|Volumes|mnt|srv|root)\//;
// A path to a file, as a link or in inline code, opens in the floating panel and has a button that copies the full path (shown on
// hover). One into the workflow's folders shows from that folder down; any other absolute one shows in full, the home folder as ~.
export function pathLinks(html) {
  const tp = document.createElement('template');
  tp.innerHTML = html;
  for (const el of tp.content.querySelectorAll('a[href], :not(pre) > code')) {
    let raw = el.tagName === 'A' ? el.getAttribute('href') : el.textContent.trim();
    if (el.tagName === 'A') { if (/^file:\/\//.test(raw)) raw = raw.slice(7); else if (/^[a-z][\w+.-]*:|^#/i.test(raw)) continue; try { raw = decodeURI(raw); } catch {} }
    else if (!/^(~?\/|\.{1,2}\/|[\w.@-]+\/)\S*$/.test(raw)) continue;
    const r = resolvePath(raw);
    if (!r) continue;
    const { full, line, home } = r, wr = wfDirs().filter((d) => full === d || full.startsWith(d + '/')).sort((a, b) => b.length - a.length)[0];
    if (full === wr || !wr && (!/^~?\//.test(raw) || !SYS.test(full))) continue;
    const root = wr || full.slice(0, full.lastIndexOf('/')), rel = full.slice(root.length + 1), id = `fx:${root}\n${rel}`;
    const label = wr ? rel : home && full.startsWith(home + '/') ? `~${full.slice(home.length)}` : full;
    const s = document.createElement('span');
    s.className = 'plink';
    s.innerHTML = `<a class="mono" href="/files/view?${esc(new URLSearchParams({ root, path: rel }))}" target="_blank" rel="noopener" data-act="plink" data-id="${esc(id)}" data-ref="${esc(full)}" title="${esc(full + line)}">${esc(label + line)}</a><button class="ghost" data-act="pcopy" data-path="${esc(full + line)}" aria-label="Copy the full path" title="Copy the full path">${I('copy')}</button>`;
    el.replaceWith(s);
  }
  return tp.innerHTML;
}
// /context comes back as Markdown ("## Context Usage", then a category table); draw its summary like the CLI does, the rest as Markdown.
// Deferred tools are not in the context (the total leaves them out), so they get no cells and a faint legend line.
export const CTXC = { 'System prompt': 1, 'System tools': 2, 'MCP tools': 3, 'Custom agents': 4, 'Memory files': 5, 'Skills': 6, 'Messages': 7 };
export const ctxNum = (x) => parseFloat(x) * ({ k: 1e3, m: 1e6 }[x.trim().slice(-1).toLowerCase()] || 1);
export function ctxHTML(t) {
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
export const CTXS = { 'MCP Tools': ['MCP tools', '/mcp'], 'Custom Agents': ['Custom agents', '.claude/agents/'], 'Memory Files': ['Memory files', '/memory'], 'Skills': ['Skills', '/skills'] };
export function ctxSec(sec) {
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
export const time = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
// One line of the conversation, as Claude Code prints it: a marker, then the body. The time is on hover.
export const ln = (cls, mk, body, at, lbl) => `<div class="ln ${cls}"${at ? ` title="${time(at)}"` : ''}><span class="mk"${lbl ? ` role="img" aria-label="${lbl}" title="${lbl}"` : ' aria-hidden="true"'}>${mk}</span><div class="lb">${body}</div></div>`;
export const ASKED = { answered: 'Answered', allowed: 'Allowed', always: 'Allowed, and not asked again', denied: 'Denied', withdrawn: 'No longer needed', ended: 'Not answered: the process ended' };
// AskUserQuestion: each question with its options (one pick, or several when multiSelect) and a box for your own answer. The picks
// live in ASK (request id -> question index -> { pick: [labels], other }), so the chat re-rendering on every update keeps them.
export const ASK = {};
function askQsHTML(a, it) {
  const done = ASKED[it.state];
  if (done) return `<div class="th">Questions from ${esc(a.id)}</div>${it.qs.map((q) => `<div class="aq"><div>${esc(q.question)}</div><div class="faint">${it.answers && it.answers[q.question] ? `Answer: <b>${esc(it.answers[q.question])}</b>` : 'Not answered'}</div></div>`).join('')}<div class="faint">${done}</div>`;
  const sel = ASK[it.rid] || {}, attr = (i) => `data-ask="${esc(it.rid)}" data-q="${i}"`;
  return `<div class="th">${esc(a.id)} asks</div>${it.qs.map((q, i) => {
    const s = sel[i] || {}, multi = !!q.multiSelect;
    return `<fieldset class="aq"><legend>${q.header ? `<span class="faint">${esc(q.header)} · </span>` : ''}${esc(q.question)}${multi ? ' <span class="faint">(pick any)</span>' : ''}</legend>${(q.options || []).map((o) => `<label class="aopt"><input type="${multi ? 'checkbox' : 'radio'}" name="aq-${esc(it.rid)}-${i}" ${attr(i)} value="${esc(o.label)}"${(s.pick || []).includes(o.label) ? ' checked' : ''}><span><b>${esc(o.label)}</b>${o.description ? ` <span class="faint">${esc(o.description)}</span>` : ''}</span></label>`).join('')}<input type="text" id="ao-${esc(it.rid)}-${i}" ${attr(i)} data-other="1" placeholder="Or write your own answer" aria-label="Your own answer" value="${esc(s.other || '')}"></fieldset>`;
  }).join('')}<div class="row"><button class="pri" data-act="askans" data-id="${esc(a.id)}" data-rid="${esc(it.rid)}">Send answers</button><button data-act="permit" data-id="${esc(a.id)}" data-rid="${esc(it.rid)}" title="Send no answers; the agent is told and carries on">Don't answer</button></div>`;
}
export function itemHTML(a, it) {
  if (it.moved || it.pulled) return '';
  const now = it.queued && a.status === 'working' && a.kind !== 'builtin' && !/^\/\S/.test(String(it.text || '').trim()) ? ` <button class="flk" data-act="sendnow" data-id="${esc(a.id)}" data-n="${a.items.indexOf(it)}" title="Send it to the agent now; it reads it at its next step instead of after this turn">Send now</button>` : '';
  const q = it.queued ? ` <span class="qtag">Queued until its turn ends</span>${now}` : it.early ? ' <span class="qtag">Sent; read at its next step</span>' : it.dropped ? ' <span class="qtag">Not delivered</span>' : it.sentNow ? ' <span class="faint">(sent now)</span>' : it.wasQueued ? ' <span class="faint">(was queued)</span>' : '';
  if (it.k === 'user') { const t = it.tpls ? it.shown : it.shown || it.text; return ln('you', '&gt;', `${it.tpls ? tchipsHTML(it.tpls.map((x) => ({ ...x, gone: !S.templates.some((t) => t.id === x.id) }))) : ''}${it.imgs ? `<div class="thumbs">${it.imgs.map((n) => `<a class="thumb" href="/images/${esc(n)}" target="_blank" rel="noopener" data-act="vimg" data-id="img:${esc(n)}" title="Open the image"><img src="/images/${esc(n)}" alt="Attached image"></a>`).join('')}</div>` : ''}${t ? `<p>${esc(t)}${q}</p>` : q}`, it.at); }
  if (it.k === 'msg') {
    const body = String(it.text).replace(/^(Message from \S+( \(workflow ".*?"\))?|Result from sub-agent [^:]+): /, '');
    const lbl = it.via === 'result' ? 'Result from sub-agent' : 'Message from';
    const src = S.agents[it.from], w = src && src.wf !== a.wf && S.workflows.find((x) => x.id === src.wf);
    return ln('msg', '&gt;', `<div class="lh">${lbl} <button class="flk" data-act="jump" data-id="${esc(it.from)}">${esc(it.from)}</button>${w ? ` in ${esc(w.name)}` : ''}${q}</div>${md(body)}`, it.at);
  }
  if (it.k === 'text') return ln(it.fin ? 'fin' : '', '●', (ctxHTML(it.text) ?? md(it.text)) + (it.fin && a.kind === 'builtin' ? `<div class="fend">Returned to ${esc(a.parent)}</div>` : ''), it.at, it.fin ? 'End of turn' : '');
  if (it.k === 'tool') {
    const n = it.name && it.text.startsWith(it.name + ' ') ? it.name : '', rest = n ? it.text.slice(n.length + 1).trim() : '';
    // No result yet: running while the agent works; an agent that stopped will never send one.
    const st = it.ok === true ? ['ok', 'Done'] : it.ok === false ? ['bad', 'Failed'] : a.status === 'working' ? ['run', 'Running'] : ['', 'No result'];
    const out = it.out ? `<code>${esc(it.out)}</code>` : st[0] === 'run' ? '<code class="faint">Running…</code>' : '';
    return ln('tool ' + st[0], '●', `<div class="th">${n ? `<b>${esc(n)}</b>${rest ? `(${esc(rest)})` : ''}` : `<b>${esc(it.text)}</b>`}</div>${out ? `<div class="out"><span aria-hidden="true">⎿</span>${out}</div>` : ''}`, it.at, st[1]);
  }
  if (it.k === 'ask' && it.qs) return ln('ask' + (ASKED[it.state] ? '' : ' open'), '?', askQsHTML(a, it), it.at, ASKED[it.state] ? 'Questions' : 'Waiting for your answers');
  if (it.k === 'ask') {
    const done = ASKED[it.state], b = (allow, always, t, tip) => `<button${allow && !always ? ' class="pri"' : ''} data-act="permit" data-id="${esc(a.id)}" data-rid="${esc(it.rid)}" data-allow="${allow ? 1 : ''}" data-always="${always ? 1 : ''}" title="${tip}">${t}</button>`;
    return ln('ask' + (done ? '' : ' open'), '?', `<div class="th">Allow <b>${esc(it.tool)}</b>?</div><pre class="mono">${esc(it.what)}</pre>${it.why ? `<div class="faint">${esc(it.why)}</div>` : ''}${done ? `<div class="faint">${done}</div>` : `<div class="row">${b(true, false, 'Allow', 'Allow this once')}${it.always ? b(true, true, 'Allow, and don\'t ask again', 'Allow it and save the rule Claude Code suggests, as its "don\'t ask again" does') : ''}${b(false, false, 'Deny', 'Deny it; the agent is told and carries on')}</div>`}`, it.at, done ? 'Permission request' : 'Waiting for your answer');
  }
  if (it.k === 'spawn') return `<button class="ln fspawn" data-act="open" data-id="${esc(it.ref)}"><span class="mk" aria-hidden="true">●</span><span class="lb">Started ${esc(it.subtype || '')} sub-agent: <b>${esc(it.text)}</b></span></button>`;
  return `<div class="fsys">${esc(it.text)}</div>`;
}
// While the agent works, the last line says so, as Claude Code's spinner line does: what it is doing and the time since the turn
// started. Waiting on a permission prompt or your answers is shown in the warning color.
function liveWhat(a) {
  const act = a.activity || '';
  if (a.items.some((it) => it.k === 'ask' && !ASKED[it.state])) return [act || 'Waiting for you', true];
  if (act === 'Stopping the turn' || act.startsWith('Waiting for')) return [act];
  const shown = a.items.filter((it) => !it.moved && !it.pulled), last = shown.at(-1);
  const run = [];
  for (let i = shown.length - 1; i >= 0 && shown[i].k === 'tool'; i--) if (shown[i].ok === undefined) run.push(shown[i]);
  if (run.length) return [run.length > 1 ? `Running ${run.length} tools` : `Running ${run[0].name || 'a tool'}`];
  return [last && last.k === 'text' ? 'Thinking' : act || 'Thinking'];
}
export function liveHTML(a) {
  if (a.status !== 'working') return '';
  const [what, you] = liveWhat(a), t = a.turn;
  const tail = `${t ? ` <span class="faint">(<span data-since="${t.at}">${since(t.at)}</span>)</span>` : ''}${a.kind !== 'builtin' && !you ? ' <span class="faint">· Esc to stop</span>' : ''}`;
  return `<div class="ln live${you ? ' you-wait' : ''}"><span class="mk" aria-hidden="true">✻</span><div class="lb">${esc(you || /…$/.test(what) ? what : what + '…')}${tail}</div></div>`;
}
export function convHTML(a) {
  let h = '';
  if (a.kind === 'builtin') h += `<div class="fctx">${I('bot')}<span>Started by ${nb(a.parent)} <button class="flk" data-act="jump" data-id="${esc(a.parent)}">${esc(a.parent)}</button>; message it through its parent.</span></div>${a.prompt ? ln('msg', '&gt;', `<div class="lh">Prompt from ${esc(a.parent)}</div>${md(a.prompt)}`) : ''}`;
  if (a.kind === 'fork') h += `<div class="fctx">${I('branch')}<span>Forked from ${nb(a.parent)} <button class="flk" data-act="jump" data-id="${esc(a.parent)}">${esc(a.parent)}</button>'s session; each turn's result goes back to it.</span></div>`;
  h += a.items.map((it) => itemHTML(a, it)).join('') + liveHTML(a);
  return h || '<div class="fsys">Nothing yet</div>';
}
