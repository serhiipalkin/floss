// Notes: Markdown files the user writes in their own editor, one folder per workflow (NOTES_DIR/<workflow id>/).
import fs from 'node:fs';
import path from 'node:path';
import { NOTES_DIR, TRASH } from '../config.js';
import { emit } from '../http/sse.js';
import { fileId } from '../ids.js';
import { openInEditor } from '../settings.js';
import { scan, setScan, workflows } from '../store/state.js';
import { titled } from '../visuals/visuals.js';

// Its first line that has text, without the heading marks; an empty note is "Empty note".
export const noteTitle = (text) => (text.split('\n').map((l) => l.replace(/^#+\s*/, '').trim()).find(Boolean) || 'Empty note').slice(0, 120);
export function scanNotes() {
  const out = [], ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
  for (const wf of ls(NOTES_DIR)) for (const f of ls(path.join(NOTES_DIR, wf))) {
    if (!f.endsWith('.md')) continue;
    const file = path.join(NOTES_DIR, wf, f);
    try { const t = fs.statSync(file).mtimeMs; out.push({ id: fileId(file), wf, file, t, title: titled(file, t, () => noteTitle(fs.readFileSync(file, 'utf8'))) }); } catch {}
  }
  return out.sort((a, b) => b.t - a.t);
}
export function notesRefresh() { const n = scanNotes(); if (JSON.stringify(n) !== JSON.stringify(scan.notes)) emit({ t: 'notes', notes: setScan('notes', n) }); }
// A new empty note, named after the time, opened in the editor.
export async function newNote(wf) {
  if (!workflows[wf]) throw new Error('No such workflow');
  const dir = path.join(NOTES_DIR, wf), d = new Date(), p = (x) => String(x).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`; // local time
  fs.mkdirSync(dir, { recursive: true });
  let file = path.join(dir, `${stamp}.md`);
  for (let k = 2; fs.existsSync(file); k++) file = path.join(dir, `${stamp}-${k}.md`);
  fs.writeFileSync(file, '');
  notesRefresh();
  await openInEditor(file);
  return scan.notes.find((n) => n.file === file);
}
// Deleted notes go to trash/notes/<wf-id>/, like deleted templates.
export function deleteNote(n) {
  const dir = path.join(TRASH, 'notes', n.wf);
  fs.mkdirSync(dir, { recursive: true });
  fs.renameSync(n.file, path.join(dir, path.basename(n.file)));
  notesRefresh();
  return { trash: dir };
}
