// /files/history: one file's git history as WebStorm shows it. Its commits on the left, the picked one's message and diff of the file
// on the right. Plain links pick a commit, so the page has no script. Any local file can be asked for, as /files/view allows.
import path from 'node:path';
import { git, sha } from '../git/git.js';
import { fileHistory, fileRepo, historyDiff } from '../git/history.js';
import { diffTables, parseDiff } from './diff.js';
import { escH } from './markdown.js';
import { DIFF_CSS, HIST_CSS } from './styles.js';

const pad = (x) => String(x).padStart(2, '0');
const when = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export async function historyPage(res, { root, rel, h, n, view }) {
  if (!root || !path.isAbsolute(root)) throw Object.assign(new Error('Not a folder'), { code: 404 });
  const f = path.resolve(root, rel || '');
  if (!f.startsWith(root + path.sep)) throw new Error('Outside the folder');
  n = Math.min(5000, Math.max(1, +n || 500)); view = view === 'split' ? 'split' : 'unified';
  const name = path.basename(f), q = (o) => `?${new URLSearchParams({ root, path: rel, n, view, h: h || '', ...o })}`;
  const page = (head, body) => {
    res.writeHead(200, { 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'content-type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(name)} · history</title><style>${DIFF_CSS}${HIST_CSS}</style></head><body>${head}${body}</body></html>`);
  };
  let repo;
  try { repo = await fileRepo(f); } catch (e) { if (e.code === 404) return page(`<header><b title="${escH(f)}">${escH(rel)}</b></header>`, `<p>${escH(e.message)}</p>`); throw e; }
  const { rows, more } = await fileHistory(repo.top, repo.rel, n);
  const commits = rows.filter((r) => r.h !== 'WORK').length, cur = (b) => b ? ' aria-current="true"' : '';
  const head = `<header><b title="${escH(f)}">${escH(repo.rel)}</b><span class="m">${commits}${more ? '+' : ''} commit${commits === 1 ? '' : 's'}</span><span class="sp"></span>
    <span class="seg"><a href="${q({ view: 'unified' })}"${cur(view === 'unified')}>Unified</a><a href="${q({ view: 'split' })}"${cur(view === 'split')}>Split</a></span></header>`;
  if (!rows.length) return page(head, '<p>No commits touch this file yet.</p>');
  const sel = rows.find((r) => r.h === h && (h === 'WORK' || sha(h))) || rows[0]; // a hash not in this file's list picks the newest row
  const list = rows.map((r) => `<a class="hs-row" href="${q({ h: r.h })}"${cur(r === sel)} title="${escH(r.s)}"><span class="hs-s">${escH(r.s)}</span>${r.h === 'WORK' ? '' : `<span class="hs-m"><span class="hs-h">${r.h.slice(0, 7)}</span><span class="hs-a">${escH(r.an)}</span><span>${when(r.at)}</span></span>`}${r.from ? `<span class="hs-r">renamed from ${escH(r.from)}</span>` : ''}</a>`).join('');
  const [text, body] = await Promise.all([historyDiff(repo.top, sel), sel.h === 'WORK' ? '' : git(repo.top, ['show', '-s', '--no-show-signature', '--format=%B', sel.h])]);
  const hunks = parseDiff(text);
  const diff = /^Binary files /m.test(text) ? '<p>Binary file: no text diff.</p>' : !hunks.length ? '<p>No changes to show.</p>'
    : view === 'unified' ? diffTables(hunks).uni('') : (({ split, uni }) => split + uni('uni'))(diffTables(hunks));
  const meta = sel.h === 'WORK' ? `<div class="hs-meta"><b>Uncommitted changes</b></div>`
    : `<div class="hs-meta"><span class="hs-h">${sel.h}</span> ${escH(sel.an)} &lt;${escH(sel.ae)}&gt; · ${when(sel.at)}<pre>${escH(body.trim())}</pre><span class="m">${escH(sel.path)}${sel.from ? ` · renamed from ${escH(sel.from)}` : ''}</span></div>`;
  page(head, `<div class="hs"><nav class="hs-list" aria-label="Commits">${list}${more ? `<a class="hs-more" href="${q({ n: n + 500 })}">Load 500 more</a>` : ''}</nav><section class="hs-det">${meta}${diff}</section></div>`);
}
