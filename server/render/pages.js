import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { chgTop } from '../changes/changes.js';
import { git } from '../git/git.js';
import { diffTables, parseDiff } from './diff.js';
import { escH, mdHTML } from './markdown.js';
import { DIFF_CSS, DOC_CSS, TASK_CSS } from './styles.js';
import { TASK_RUN } from './csp.js';

export async function fileDiff(res, id, rel, view, ctx) {
  const top = chgTop(id), f = path.resolve(top, rel || '');
  if (!f.startsWith(top + path.sep)) throw new Error('Outside the repository');
  const U = ctx === 'all' ? '-U100000' : '-U3', name = path.basename(f);
  let text = '', what = 'Uncommitted changes';
  const tracked = await git(top, ['ls-files', '--error-unmatch', '--', rel]).then(() => true, () => false);
  if (tracked) {
    text = await git(top, ['diff', U, 'HEAD', '--', rel]);
    if (!text.trim()) {
      const [h, ...sub] = (await git(top, ['log', '-1', '--format=%H%x09%s', '--', rel])).trim().split('\t');
      if (h) { text = await git(top, ['diff-tree', '--root', '-p', U, '-m', '--first-parent', '--no-commit-id', h, '--', rel]); what = `No uncommitted changes. Last commit ${h.slice(0, 7)}: ${sub.join('\t')}`; }
    }
  } else if (fs.existsSync(f)) {
    const buf = fs.readFileSync(f);
    if (!buf.subarray(0, 8000).includes(0) && buf.length <= 2 << 20) { const ls = buf.toString('utf8').replace(/\n$/, '').split('\n'); text = `@@ -0,0 +1,${ls.length} @@\n${ls.map((l) => '+' + l).join('\n')}`; }
    what = 'New file, not in git yet';
  }
  const hunks = parseDiff(text), rows = hunks.flatMap((h) => h.rows), plus = rows.filter((r) => r.t === '+').length, minus = rows.filter((r) => r.t === '-').length;
  const q = (o) => `?${new URLSearchParams({ repo: id, path: rel, view, ctx, ...o })}`, cur = (b) => b ? ' aria-current="true"' : '';
  const head = `<header><b title="${escH(f)}">${escH(rel)}</b><span class="m">${escH(what)}</span>${rows.length ? `<span class="pa">+${plus}</span><span class="pd">−${minus}</span>` : ''}<span class="sp"></span>
    <span class="seg"><a href="${q({ view: 'split' })}"${cur(view !== 'unified')}>Split</a><a href="${q({ view: 'unified' })}"${cur(view === 'unified')}>Unified</a></span>
    <span class="seg"><a href="${q({ ctx: '' })}"${cur(ctx !== 'all')}>Changes only</a><a href="${q({ ctx: 'all' })}"${cur(ctx === 'all')}>Whole file</a></span></header>`;
  let body;
  if (/^Binary files /m.test(text)) body = '<p>Binary file: no text diff.</p>';
  else if (!hunks.length) body = `<p>${tracked || fs.existsSync(f) ? 'No changes to show.' : 'The file is gone and was never committed.'}</p>`;
  else { const t = diffTables(hunks); body = view === 'unified' ? t.uni('') : t.split + t.uni('uni'); }
  res.writeHead(200, { 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'content-type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escH(name)} · diff</title><style>${DIFF_CSS}</style></head><body>${head}${body}</body></html>`);
}
// The h2 and h3 headings get ids and a contents list on the right (plain links: no script). Hidden when narrow.
// A relative link (mockup.html, ../plans/p.md#step) points at a file next to the doc: it becomes vscode://file/<full path>, the link
// the page's click handler opens in the floating panel (a relative one would resolve against the page's own address and break).
// A ```mermaid fence is drawn by mermaid from a CDN with a pinned version, in the page's light or dark scheme; only pages that have one load it.
const MERMAID_LIB = 'https://cdn.jsdelivr.net/npm/mermaid@11.4.1/', MERMAID_RUN = `import mermaid from '${MERMAID_LIB}dist/mermaid.esm.min.mjs';mermaid.initialize({startOnLoad:false,theme:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'default'});await mermaid.run({querySelector:'pre.mermaid'});`;
const MERMAID = `<script type="module">${MERMAID_RUN}</script>`;
// The button in the top right corner switches the text between a fixed reading width and the page's full width; the choice is kept in this browser for every doc.
const WIDTH_RUN = `const r=document.documentElement,b=document.getElementById('wbtn'),k='floss.docWide',set=(w)=>{r.classList.toggle('wide',w);b.setAttribute('aria-pressed',w);b.title=w?'Fixed width':'Full width';};let w=false;try{w=localStorage.getItem(k)==='1';}catch{}set(w);b.onclick=()=>{w=!w;set(w);try{localStorage.setItem(k,w?'1':'0');}catch{}};`;
const WIDTH = `<button id="wbtn" type="button" aria-label="Full width" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg></button><script>${WIDTH_RUN}</script>`;
const hash = (s) => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`;
// What a doc page may load: styles, images, the width button's inline script (by its hash), and for a page with a mermaid fence its inline script and mermaid's own files.
export const docCsp = (html) => `default-src 'none'; style-src 'unsafe-inline'; img-src * data:; script-src ${html.includes(MERMAID) ? `${MERMAID_LIB} ${hash(MERMAID_RUN)} ` : ''}${hash(WIDTH_RUN)}`;
export function docPage(d) {
  const toc = [], used = new Set(), dir = path.dirname(d.file);
  const body = mdHTML(fs.readFileSync(d.file, 'utf8')).replace(/<a href="(?![a-z][\w+.-]*:|[#/])([^"?#]+)[^"]*">/gi, (m, rel) => {
    let f; try { f = path.resolve(dir, decodeURIComponent(rel.replace(/&amp;/g, '&'))); } catch { return m; }
    return `<a href="vscode://file${escH(encodeURI(f))}">`;
  }).replace(/<h([23])>(.*?)<\/h\1>/g, (m, n, h) => {
    const text = h.replace(/<[^>]*>/g, ''), base = text.replace(/&[^;]+;/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';
    let id = base; for (let k = 2; used.has(id); k++) id = `${base}-${k}`;
    used.add(id); toc.push(`<a class="h${n}" href="#${id}">${text}</a>`);
    return `<h${n} id="${id}">${h}</h${n}>`;
  });
  const nav = toc.length > 1 ? `<nav aria-label="Contents"><b>Contents</b>${toc.join('')}</nav>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(d.title)}</title><style>${DOC_CSS}</style></head><body>${WIDTH}<div${nav ? ' class="toc"' : ''}><main>${body}</main>${nav}</div>${body.includes('<pre class="mermaid">') ? MERMAID : ''}</body></html>`;
}

// One background task of an agent (a shell, as in the CLI's /tasks detail view): its description and the end of its output,
// read live by the page's script, with a button that stops it.
export function taskPage(a, t) {
  const api = `/api/agents/${encodeURIComponent(a.id)}/tasks/${encodeURIComponent(t.id)}`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(t.desc)}</title><style>${TASK_CSS}</style></head><body data-api="${escH(api)}"><header><b>${escH(t.desc)}</b><span id="st">Loading</span><button id="stop" hidden>Stop task</button></header><pre></pre><script>${TASK_RUN}</script></body></html>`;
}
