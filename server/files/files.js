// One folder's entries for the Files block: a folder of the workflow (wfFolders) and a path inside it.
// Folders first, then files, by name; .git and .DS_Store left out, as VS Code's default files.exclude does. Only createEntry writes.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { ghosttyArgv, shq } from '../tasks/tasksjson.js';
import { chgTop } from '../changes/changes.js';
import { OUT_RUN, OUT_RUN_HASH, fxOutline } from './outline.js';
import { git } from '../git/git.js';
import { HLJS, HLJS_SRI, HL_RUN, HL_RUN_HASH } from '../render/csp.js';
import { escH } from '../render/markdown.js';
import { docCsp, docPage } from '../render/pages.js';
import { FX_CSS } from '../render/styles.js';
import { scan, wfFolders, workflows } from '../store/state.js';

export const FX_HIDE = new Set(['.git', '.DS_Store']);
export function listDir(wf, root, rel) {
  const w = workflows[wf];
  if (!w || !wfFolders(w).includes(root)) throw Object.assign(new Error('Not a folder of this workflow'), { code: 404 });
  const dir = path.resolve(root, rel || '.');
  if (dir !== root && !dir.startsWith(root + path.sep)) throw new Error('Outside the folder');
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !FX_HIDE.has(e.name)).map((e) => {
    let d = e.isDirectory();
    if (e.isSymbolicLink()) try { d = fs.statSync(path.join(dir, e.name)).isDirectory(); } catch {}
    return { n: e.name, d };
  }).sort((a, b) => b.d - a.d || a.n.localeCompare(b.n, undefined, { numeric: true, sensitivity: 'base' }));
}
// Makes an empty file or a folder called name inside a folder of the workflow; it must not exist yet, and name is one path segment.
export function createEntry(wf, root, rel, name, dir) {
  const w = workflows[wf];
  if (!w || !wfFolders(w).includes(root)) throw Object.assign(new Error('Not a folder of this workflow'), { code: 404 });
  if (!name || name === '.' || name === '..' || /[/\\\0]/.test(name)) throw new Error('Use a name without slashes.');
  const parent = path.resolve(root, rel || '.');
  if (parent !== root && !parent.startsWith(root + path.sep)) throw new Error('Outside the folder');
  const f = path.join(parent, name);
  try { if (dir) fs.mkdirSync(f); else fs.writeFileSync(f, '', { flag: 'wx' }); }
  catch (e) { throw new Error(e.code === 'EEXIST' ? `${name} already exists here.` : e.message); }
  delete findCache[root];
  return { path: path.relative(root, f) };
}
// Opens a Ghostty window with a login shell in a folder of the workflow (the same window a task's Open in Ghostty makes).
export function openTerminal(wf, root, rel) {
  const w = workflows[wf];
  if (!w || !wfFolders(w).includes(root)) throw Object.assign(new Error('Not a folder of this workflow'), { code: 404 });
  const cwd = path.resolve(root, rel || '.');
  if (cwd !== root && !cwd.startsWith(root + path.sep)) throw new Error('Outside the folder');
  if (process.platform !== 'darwin') throw new Error('Opening a terminal works on macOS only');
  const shell = process.env.SHELL || '/bin/sh';
  return new Promise((ok, no) => execFile('osascript', ghosttyArgv({ cwd, cmd: `exec ${shq(shell)} -l` }, shell), (e, so, se) => (e ? no(new Error(String(se).trim() || e.message)) : ok({}))));
}
// Every file under a workflow's folders, for the composer's "@" menu: tracked and untracked files git doesn't ignore, or, outside a
// git checkout, a walk that skips .git and node_modules (at most FIND_MAX files). Kept FIND_TTL ms per folder.
export const FIND_MAX = 20000, FIND_TTL = 10000, findCache = {}; // root -> { t, files }
export function walkFiles(root) {
  const out = [], walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (out.length >= FIND_MAX) return;
      if (FX_HIDE.has(e.name) || e.name === 'node_modules') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) { try { walk(p); } catch {} } else out.push(path.relative(root, p));
    }
  };
  walk(root);
  return out;
}
export async function findFiles(wf) {
  const w = workflows[wf];
  if (!w) throw Object.assign(new Error('No such workflow'), { code: 404 });
  return Promise.all(wfFolders(w).map(async (root) => {
    const c = findCache[root];
    if (c && Date.now() - c.t < FIND_TTL) return { root, files: c.files };
    let files;
    try { files = (await git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])).split('\0').filter(Boolean).slice(0, FIND_MAX); }
    catch { try { files = walkFiles(root); } catch { files = []; } }
    findCache[root] = { t: Date.now(), files };
    return { root, files };
  }));
}
export const FX_LANGS = { javascript: 'js mjs cjs jsx', typescript: 'ts mts cts tsx', json: 'json jsonc jsonl', yaml: 'yml yaml', xml: 'html htm xml svg vue', css: 'css', scss: 'scss', less: 'less',
  bash: 'sh bash zsh', python: 'py', go: 'go', rust: 'rs', ruby: 'rb', java: 'java', kotlin: 'kt kts', swift: 'swift', c: 'c h', cpp: 'cpp cc hpp', csharp: 'cs',
  php: 'php', lua: 'lua', sql: 'sql', ini: 'ini toml conf cfg', diff: 'diff patch', graphql: 'graphql gql', perl: 'pl', r: 'r' };
export const FX_LANG = Object.fromEntries(Object.entries(FX_LANGS).flatMap(([l, es]) => es.split(' ').map((e) => [e, l])));
export const fxLang = (name, ext) => FX_LANG[ext] || (/^\.(zshrc|bashrc|zprofile|profile)$/.test(name) ? 'bash' : /^\.(npmrc|editorconfig|env.*)$/.test(name) ? 'ini' : name === 'Makefile' ? 'makefile' : '');
export const FX_IMG = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', bmp: 'image/bmp' };
// The version of a file on show, by root and path as /files/view or by repo and path as /files/diff (whose view also changes with
// a new commit): it differs once the file or HEAD does, so the page knows to reload it; '' when the file is gone.
export function fileStat(root, repo, rel) {
  const r = repo && scan.repos.find((x) => x.id === repo), top = repo ? chgTop(repo) : root;
  if (!top || !path.isAbsolute(top)) throw Object.assign(new Error('Not a folder'), { code: 404 });
  const f = path.resolve(top, rel || '');
  if (!f.startsWith(top + path.sep)) throw new Error('Outside the folder');
  let v = '';
  try { const st = fs.statSync(f); v = `${st.mtimeMs}:${st.size}`; } catch {}
  return { v: r ? `${v}@${r.sha}` : v };
}
// Any local folder can be the root: a page's links to files outside the workflows' folders show here too (the owner's call); read-only.
export function fileView(res, root, rel) {
  if (!root || !path.isAbsolute(root)) throw Object.assign(new Error('Not a folder'), { code: 404 });
  const f = path.resolve(root, rel || '');
  if (!f.startsWith(root + path.sep)) throw new Error('Outside the folder');
  const st = fs.statSync(f), name = path.basename(f), ext = path.extname(f).slice(1).toLowerCase();
  const head = { 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src * data:" };
  if (FX_IMG[ext]) { res.writeHead(200, { ...head, 'content-type': FX_IMG[ext] }); return fs.createReadStream(f).pipe(res); }
  const page = (body) => { res.writeHead(200, { ...head, 'content-type': 'text/html; charset=utf-8' }); res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escH(name)}</title><style>${FX_CSS}</style></head><body>${body}</body></html>`); };
  if (!st.isFile()) return page('<p>Not a file.</p>');
  if (st.size > 2 << 20) return page(`<p>${escH(name)} is ${(st.size / 1048576).toFixed(1)} MB, too large to show here.</p>`);
  const buf = fs.readFileSync(f);
  if (buf.subarray(0, 8000).includes(0)) return page(`<p>${escH(name)} is a binary file.</p>`);
  if (ext === 'md') { const html = docPage({ file: f, title: name }); res.writeHead(200, { ...head, 'content-security-policy': docCsp(html), 'content-type': 'text/html; charset=utf-8' }); return res.end(html); }
  const text = buf.toString('utf8').replace(/\n$/, ''), lines = text.split('\n'), lang = st.size <= 512 << 10 && fxLang(name, ext), nav = fxOutline(f, ext, lines);
  const src = [lang && `${HLJS} '${HL_RUN_HASH}'`, nav && `'${OUT_RUN_HASH}'`].filter(Boolean).join(' ');
  if (src) head['content-security-policy'] = `default-src 'none'; style-src 'unsafe-inline'; script-src ${src}`;
  page(`<div class="fxo"><div class="code"><div class="src"><pre class="ln" aria-hidden="true">${lines.map((_, i) => `<span id="L${i + 1}">${i + 1}</span>`).join('\n')}</pre><pre><code${lang ? ` class="language-${lang}"` : ''}>${escH(text)}</code></pre></div></div>${nav}</div>${lang ? `<script src="${HLJS}" integrity="${HLJS_SRI}" crossorigin="anonymous"></script><script>${HL_RUN}</script>` : ''}${nav ? `<script>${OUT_RUN}</script>` : ''}`);
}
