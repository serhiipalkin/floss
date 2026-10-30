import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { labelPath, rel } from '../agents/labels.js';
import { REPO } from '../config.js';
import { fileId } from '../ids.js';
import { agents, roots } from '../store/state.js';

export const tcache = {};
export function visualTitle(file, name) {
  const h = (fs.readFileSync(file, 'utf8').match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i) || [])[1];
  const t = h && h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return t || name.replace(/\.html$/, '').replace(/[-_]+/g, ' ');
}
// Who wrote a page: the last agent with a Write or Edit of that path in its chat (items keep the path as toolLabel gave it).
export function writers() {
  const w = {};
  for (const a of Object.values(agents)) for (const it of a.items || []) if (it && it.k === 'tool' && (it.name === 'Write' || it.name === 'Edit')) w[labelPath(it)] = a.id;
  return w;
}
// The title of a page or doc, read again only when the file changes (tcache: file -> { t, title }).
export const titled = (file, t, f) => { const c = tcache[file]; if (!c || c.t !== t) tcache[file] = { t, title: f() }; return tcache[file].title; };
export function scanVisuals(by) {
  const out = [];
  const ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
  for (const root of roots()) {
    const base = path.join(root, '.superpowers', 'brainstorm');
    for (const s of ls(base)) for (const f of ls(path.join(base, s, 'content'))) {
      if (!f.endsWith('.html') || /^(waiting|ready)\.html$/.test(f)) continue;
      const file = path.join(base, s, 'content', f);
      try {
        const t = fs.statSync(file).mtimeMs;
        out.push({ id: fileId(file), root, repo: root === REPO, file, path: path.relative(root, file), t, title: titled(file, t, () => visualTitle(file, f)), agent: by[rel(file)] || null });
      } catch {}
    }
  }
  return out.sort((a, b) => b.t - a.t);
}
// A doc is a Markdown file an agent created or changed with Write or Edit, so the list comes from the chats, not a folder scan.
// Deleted ones drop out; the root is the deepest of roots() that holds it, else its own folder.
export function scanDocs(by) {
  const out = [], rs = roots().sort((a, b) => b.length - a.length);
  for (const [p, agent] of Object.entries(by)) {
    if (!p.endsWith('.md')) continue;
    const file = path.resolve(REPO, p), root = rs.find((r) => file.startsWith(r + path.sep)) || path.dirname(file);
    try {
      const t = fs.statSync(file).mtimeMs, name = path.basename(file);
      out.push({ id: fileId(file), root, repo: root === REPO, file, path: path.relative(root, file), t, title: titled(file, t, () => ((fs.readFileSync(file, 'utf8').match(/^# +(.+?)[ #]*$/m) || [])[1] || name).trim()), agent });
    } catch {}
  }
  return out.sort((a, b) => b.t - a.t);
}
// Content fragments are wrapped in the companion's own frame (its theme and classes), as its server does; full documents are served as they are.
export function frameTemplate() {
  const base = path.join(os.homedir(), '.claude', 'plugins', 'cache', 'claude-plugins-official', 'superpowers');
  let vers = []; try { vers = fs.readdirSync(base).sort((a, b) => b.localeCompare(a, undefined, { numeric: true })); } catch {}
  for (const v of vers) { try { return fs.readFileSync(path.join(base, v, 'skills', 'brainstorming', 'scripts', 'frame-template.html'), 'utf8').replace('<div class="status">Connecting…</div>', ''); } catch {} }
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="font-family:system-ui,sans-serif;margin:24px"><!-- CONTENT --></body></html>';
}
export function visualPage(v) {
  const raw = fs.readFileSync(v.file, 'utf8'), head = raw.trimStart().slice(0, 9).toLowerCase();
  return head.startsWith('<!doctype') || head.startsWith('<html') ? raw : frameTemplate().replace('<!-- CONTENT -->', () => raw);
}
