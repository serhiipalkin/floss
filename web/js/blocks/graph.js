// Git graph: the commit graph of one repo, as in VS Code's and JetBrains' Git log: one row per commit, newest first, every branch,
// lanes drawn on the left. A click on a commit shows its message and changed files; a click on a file shows its diff.
// Painted on its own (graphPaint), only when its data or selection changes, so the rest of the page re-rendering keeps its scroll.
// The block can be duplicated ("graph~<id>"), each copy showing its own repo; GS holds each one's state by block id.
import { flash, openChat } from './chats.js';
import { base, mergeRepos, repoRows } from './repos.js';
import { addBlock, ccToggle, rowOf } from '../layout.js';
import { on } from '../router.js';
import { collPaint } from '../side.js';
import { S, UI, inBlock } from '../state.js';
import { $, I, esc, store } from '../util.js';

export const GS = {}, isGraph = (k) => k === 'graph' || k.startsWith('graph~');
export const gKey = (k) => k === 'graph' ? 'floss.gRepo' : `floss.gRepo.${k}`;
export const gst = (k) => GS[k] || (GS[k] = { repo: store.get(gKey(k), ''), n: 300, data: null, err: '', sel: null, det: {}, diff: {}, opts: '' });
export const gBody = (k) => document.getElementById(`b-${k}`);
export const gRepos = () => mergeRepos(repoRows());
export const gq = (G, o) => new URLSearchParams({ repo: G.repo, ...o }).toString();
// A server started before these routes existed answers 404 with no body.
export async function gget(url) {
  const r = await fetch(url), t = await r.text(), j = t ? JSON.parse(t) : {};
  if (r.status === 404 && !t) throw new Error('this server is older than the page; restart the server (npm run restart)');
  if (!r.ok) throw new Error(j.error || r.statusText || `HTTP ${r.status}`);
  return j;
}
// Reloaded whenever an agent works in a repo; an opened commit and its diffs stay open (commits don't change, the uncommitted ones do).
export async function graphLoad(k) {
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
export function graphRepo(k, id) { const G = gst(k); G.repo = id; store.set(gKey(k), id); G.sel = null; G.data = null; G.det = {}; G.diff = {}; G.n = 300; graphPaint(k); graphLoad(k); }
// Lanes: each holds the hash it waits for. A commit takes the lane waiting for it (others waiting for it merge in), its first parent
// carries on in that lane unless a lane already waits for it, and other parents get a free lane. Per row: edges in the top half
// (into the dot or passing through) and the bottom half (from the dot to its parents' lanes).
export function gLanes(cs) {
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
export const GC = ['--accent', '--fam2', '--fam3', '--fam4', '--sub', '--bad'], gcol = (i) => `var(${GC[i % GC.length]})`;
export const GH = 26, GW = 14, gx = (i) => GW / 2 + i * GW;
export const gseg = (x1, y1, x2, y2, i) => `<path d="M${x1} ${y1}${x1 === x2 ? `L${x2} ${y2}` : `C${x1} ${(y1 + y2) / 2} ${x2} ${(y1 + y2) / 2} ${x2} ${y2}`}" stroke="${gcol(i)}"/>`;
export function gSvg({ c, col, pre, outs }, w) {
  let s = '';
  pre.forEach((h, i) => { if (h == null) return; s += h === c.h ? gseg(gx(i), 0, gx(col), GH / 2, i) : gseg(gx(i), 0, gx(i), GH, i); });
  outs.forEach((j) => { s += gseg(gx(col), GH / 2, gx(j), GH, j); });
  const dot = c.h === 'WORK' ? `<circle cx="${gx(col)}" cy="${GH / 2}" r="4" fill="var(--surface)" stroke="${gcol(col)}" stroke-dasharray="2 2"/>`
    : `<circle cx="${gx(col)}" cy="${GH / 2}" r="${c.p.length > 1 ? 3 : 4}" fill="${c.p.length > 1 ? 'var(--surface)' : gcol(col)}" stroke="${gcol(col)}"/>`;
  return `<svg class="gsv" width="${w * GW}" height="${GH}" aria-hidden="true">${s}${dot}</svg>`;
}
// %D refs: "HEAD -> main", "tag: v1", "origin/main", "main"; a remote branch starts with one of the repo's remote names.
export function gRefs(refs, remotes) {
  return refs.map((r) => {
    if (r === 'HEAD') return `<span class="gref ghead" title="Detached HEAD">HEAD</span>`;
    if (r.startsWith('HEAD -> ')) return `<span class="gref ghead" title="Current branch (HEAD)">${esc(r.slice(8))}</span>`;
    if (r.startsWith('tag: ')) return `<span class="gref gtag" title="Tag">${esc(r.slice(5))}</span>`;
    const remote = remotes.some((m) => r.startsWith(`${m}/`));
    return `<span class="gref${remote ? ' grem' : ''}" title="${remote ? 'Remote branch' : 'Branch'}">${esc(r)}</span>`;
  }).join('');
}
export const gdate = (t) => new Date(t).toLocaleString([], { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
export function gDetHTML(G, c) {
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
export function gDiffHTML(df) {
  if (df === 1) return `<div class="gdiff faint">Loading…</div>`;
  if (df.err) return `<div class="gdiff" style="color:var(--bad)">${esc(df.err)}</div>`;
  if (!df.text.trim()) return `<div class="gdiff faint">No text diff (new untracked file, binary, or mode change only).</div>`;
  const ls = df.text.replace(/\n$/, '').split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ )/.test(l));
  return `<pre class="gdiff">${ls.map((l) => `<span class="${l[0] === '+' ? 'gadd' : l[0] === '-' ? 'gdel' : l.startsWith('@@') ? 'ghunk' : ''}">${esc(l) || ' '}</span>`).join('')}</pre>`;
}
// The header's picker; the block's label (Arrange's cards) names its repo, so copies can be told apart.
export function graphHead(k) {
  const G = gst(k), rs = gRepos(), key = JSON.stringify([G.repo, rs.map((r) => [r.id, r.top, r.branch])]);
  if (key === G.opts) return; G.opts = key;
  const cur = rs.find((r) => r.id === G.repo);
  $(`#live [data-blk="${CSS.escape(k)}"]`).setAttribute('aria-label', cur ? `Git graph: ${base(cur.top)} · ${cur.branch}` : 'Git graph');
  document.getElementById(`sort-${k}`).innerHTML = `<span class="row" style="gap:4px"><select data-grepo="${esc(k)}" aria-label="Repository" title="The repository whose commits are shown">${rs.length ? '' : `<option value="">No repository</option>`}${rs.map((r) => `<option value="${r.id}"${r.id === G.repo ? ' selected' : ''}>${esc(base(r.top))} · ${esc(r.branch)}</option>`).join('')}</select><button class="ghost" data-act="grefresh" title="Read the commits again" aria-label="Refresh the graph">↻</button></span>`;
}
export function graphPaint(k) {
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
export async function graphSel(k, h) {
  const G = gst(k), d = G.data; if (!d) return;
  if (G.sel === h) { G.sel = null; return graphPaint(k); }
  if (h !== 'WORK' && !d.commits.some((c) => c.h === h)) return; // a parent beyond what's loaded
  G.sel = h; graphPaint(k);
  const row = gBody(k).querySelector(`[data-h="${h}"]`); if (row) { row.scrollIntoView({ block: 'nearest' }); }
  if (!G.det[h]) { try { G.det[h] = await gget(`/api/git/commit?${gq(G, { h })}`); } catch (e) { G.det[h] = { err: e.message }; } if (G.sel === h) graphPaint(k); }
}
export async function graphDiff(k, path) {
  const G = gst(k), h = G.sel, key = `${h}:${path}`;
  if (G.diff[key]) { delete G.diff[key]; return graphPaint(k); }
  G.diff[key] = 1; graphPaint(k);
  try { G.diff[key] = await gget(`/api/git/diff?${gq(G, { h, path })}`); } catch (e) { G.diff[key] = { err: e.message }; }
  graphPaint(k);
}
// From a Repos row: show that repo's graph in a graph block of this view (one already showing it, else the first), adding the block if there is none.
export function graphOpen(id) {
  const gs = UI.lay.filter((p) => isGraph(p.id)).map((p) => p.id);
  const k = gs.find((x) => gst(x).repo === id) || gs[0] || 'graph';
  if (id !== gst(k).repo || !gst(k).data) graphRepo(k, id);
  blkShow(k, 'repos');
}
// Makes block k visible: in this view (after block `after` when it isn't there), opened if collapsed, its column and row unfolded.
function blkReveal(k, after) {
  if (!UI.lay.some((p) => p.id === k)) addBlock(k, after);
  if (UI.coll[k]) { delete UI.coll[k]; store.set('floss.coll', UI.coll); collPaint(); }
  const c = Math.min(UI.lay.find((p) => p.id === k).col, UI.lc - 1), r = rowOf(c);
  if (UI.cc.c.includes(c)) ccToggle('c', c);
  if (UI.lr.length > 1 && UI.cc.r.includes(r)) ccToggle('r', r);
}
// Brings block k into this view, opens it if collapsed, unfolds its column and row, scrolls to it and flashes it.
export function blkShow(k, after) {
  blkReveal(k, after);
  const b = $(`#live [data-blk="${CSS.escape(k)}"]`); b.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(b);
}
// Goes to block k, or to chat chatId (in block k, or in a block of its own) when given: its message box is focused. The caller closes any dialog.
export function goTo(k, chatId) {
  if (!chatId) return blkShow(k);
  if (!inBlock(chatId)) blkReveal(k); // openChat scrolls to the chat itself, so no second scroll here
  openChat(chatId);
  requestAnimationFrame(() => { const t = $(`[data-draft="${CSS.escape(chatId)}"]`); if (t) t.focus({ preventScroll: true }); });
}
// A graph block's section; copies have a × that takes them out of the view.
export function graphSection(k) {
  $('#live').insertAdjacentHTML('beforeend', `<section class="panel" data-blk="${esc(k)}" aria-label="Git graph"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}${I('branch')}<h2>Git graph</h2><span class="cnt" id="cnt-${esc(k)}"></span><span style="flex:1"></span><span id="sort-${esc(k)}"></span>${dupBtn('gdup', 'to show another repo or worktree side by side')}${k === 'graph' ? '' : closeBtn(k)}</header><div class="pb gpb" id="b-${esc(k)}"></div></section>`);
  graphPaint(k); if (S.workflows.length) graphLoad(k); // before the snapshot the repo list is unknown; it loads them all
}
// Copies saved in this view's layout get their sections back.
export function graphSections() { for (const p of UI.lay) if (p.id.startsWith('graph~') && !$(`#live [data-blk="${CSS.escape(p.id)}"]`)) graphSection(p.id); }
// A duplicable block's Duplicate (act: its action; tip says what the copy is for) and a copy's ×.
export const dupBtn = (act, tip) => `<button class="ghost gdup" data-act="${act}" aria-label="Duplicate" title="Add a copy of this block below it, ${tip}">${I('copy')}<span class="bl">Duplicate</span></button>`;
export const closeBtn = (k) => `<button class="ghost" data-act="bclose" data-id="${esc(k)}" aria-label="Close this block" title="Close this block">×</button>`;
// Copy c of block k, made by section(c), right below k, scrolled to and flashed.
export function blkDup(k, c, section) {
  section(c);
  addBlock(c, k);
  const b = $(`#live [data-blk="${CSS.escape(c)}"]`); b.scrollIntoView({ behavior: 'smooth', block: 'start' }); flash(b);
}
// The copy starts on the same repo.
export function graphDup(k) {
  const c = `graph~${Date.now().toString(36)}`;
  store.set(gKey(c), gst(k).repo);
  blkDup(k, c, graphSection);
}

on('graph', (b, id, e) => { return graphOpen(id); });
on('gsel', (b, id, e) => { return graphSel(b.closest('[data-blk]').dataset.blk, id); });
on('gdiff', (b, id, e) => { return graphDiff(b.closest('[data-blk]').dataset.blk, id); });
on('grefresh', (b, id, e) => { return graphLoad(b.closest('[data-blk]').dataset.blk); });
on('gmore', (b, id, e) => { { const k = b.closest('[data-blk]').dataset.blk; gst(k).n += 300; return graphLoad(k); } });
on('gdup', (b, id, e) => { return graphDup(b.closest('[data-blk]').dataset.blk); });
