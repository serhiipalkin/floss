import fs from 'node:fs';
import path from 'node:path';
import { clip } from '../agents/labels.js';
import { TPL_GLOBAL, TPL_WF, TRASH } from '../config.js';
import { emit } from '../http/sse.js';
import { writeAtomic } from '../store/persist.js';
import { scan, workflows, setScan } from '../store/state.js';
import { fileId } from '../ids.js';

export function scanTemplates() {
  const out = [], ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
  const dirs = [[TPL_GLOBAL, null], ...ls(TPL_WF).map((wf) => [path.join(TPL_WF, wf), wf])];
  for (const [dir, wf] of dirs) for (const f of ls(dir)) {
    if (!f.endsWith('.json')) continue;
    const file = path.join(dir, f.replace(/\.json$/, '.html'));
    try {
      const m = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      out.push({ id: fileId(file), name: m.name, desc: m.desc || '', wf, file, from: m.from || null, created: m.created || 0, t: fs.statSync(file).mtimeMs });
    } catch {}
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
export const tplDir = (wf) => (wf ? path.join(TPL_WF, wf) : TPL_GLOBAL);
export const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'template';
// Where a template named `name` goes in a scope; another one there with the same file name is refused.
export function tplFile(name, wf, self) {
  const n = clip(String(name || '').trim(), 60);
  if (!n) throw new Error('Write a name first');
  if (wf && !workflows[wf]) throw new Error('No such workflow');
  const file = path.join(tplDir(wf), `${slug(n)}.html`);
  if (file !== self && fs.existsSync(file)) throw new Error(`There is already a template named "${n}" ${wf ? 'in this workflow' : 'for all workflows'}`);
  return { n, file };
}
export const tplMeta = (file) => file.replace(/\.html$/, '.json');
export function tplRefresh() { const t = scanTemplates(); if (JSON.stringify(t) !== JSON.stringify(scan.templates)) emit({ t: 'templates', templates: setScan('templates', t) }); }
export function saveTemplate({ visual, name, desc, wf }) {
  const v = scan.visuals.find((x) => x.id === visual);
  if (!v || !fs.existsSync(v.file)) throw new Error('That visual is gone');
  const { n, file } = tplFile(name, wf || null);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.copyFileSync(v.file, file);
  writeAtomic(tplMeta(file), { name: n, desc: clip(String(desc || '').trim(), 300), from: v.file, created: Date.now() });
  tplRefresh();
  return scan.templates.find((x) => x.file === file);
}
// Rename it or move it to another scope; its id follows its file, so it changes too.
export function editTemplate(t, { name, desc, wf }) {
  const { n, file } = tplFile(name, wf || null, t.file), meta = JSON.parse(fs.readFileSync(tplMeta(t.file), 'utf8'));
  if (file !== t.file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.renameSync(t.file, file); fs.renameSync(tplMeta(t.file), tplMeta(file));
  }
  writeAtomic(tplMeta(file), { ...meta, name: n, desc: clip(String(desc || '').trim(), 300) });
  tplRefresh();
  return scan.templates.find((x) => x.file === file);
}
// Deleted templates go to trash/templates/, like deleted workflows.
export function deleteTemplate(t) {
  const dir = path.join(TRASH, 'templates', `${path.basename(t.file, '.html')}-${Date.now()}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.renameSync(t.file, path.join(dir, path.basename(t.file))); fs.renameSync(tplMeta(t.file), path.join(dir, path.basename(tplMeta(t.file))));
  tplRefresh();
  return { trash: dir };
}
// Templates attached to a message go in as plain text ahead of it, so any agent can use them: no tool, skill or file access needed.
// The chat shows only what you typed, with the templates' names.
export function useTemplates(ids, wf) {
  const ts = (Array.isArray(ids) ? ids : []).map((id) => {
    const t = scan.templates.find((x) => x.id === id && (!x.wf || x.wf === wf));
    if (!t || !fs.existsSync(t.file)) throw new Error('An attached template is gone; remove it and pick it again');
    return t;
  });
  const text = ts.map((t) => `[Visual template "${t.name}"${t.desc ? ` (for: ${t.desc})` : ''}: build every page you show with the visual companion in this reply from this template. Keep its look, layout and components (styles, structure, class names); replace its content with what you are showing. Its HTML:]\n\`\`\`html\n${fs.readFileSync(t.file, 'utf8').trim()}\n\`\`\`\n\n`).join('');
  return { text, tpls: ts.map((t) => ({ id: t.id, name: t.name })) };
}
