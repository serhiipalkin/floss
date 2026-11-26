// Projects: a name, folders and an optional project layout (the page's saved block arrangement); each holds workflows.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { clip } from '../agents/labels.js';
import { REPO, TRASH, PROJ_DIR } from '../config.js';
import { emit } from '../http/sse.js';
import { flush, saveProject } from '../store/persist.js';
import { projects, workflows, nextSeq } from '../store/state.js';
import { queueSummary } from '../workflows/summary.js';

// Folders typed by the user: one per line or as an array; ~ expands; each must be an existing directory.
export function cleanDirs(v) {
  const list = (Array.isArray(v) ? v : String(v || '').split('\n')).map((d) => String(d).trim()).filter(Boolean)
    .map((d) => path.resolve(REPO, d.replace(/^~(?=$|\/)/, os.homedir())));
  const bad = list.filter((d) => { try { return !fs.statSync(d).isDirectory(); } catch { return true; } });
  if (bad.length) throw new Error(`Not a folder: ${bad.join(', ')}`);
  return [...new Set(list)];
}
const isDir = (d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } };
export const existingDirs = (p) => p.dirs.filter(isDir);
const idNum = (p) => +p.id.slice(5);
// The project a workflow joins when none is named: the lowest id not archived, or a new one named like the workflow.
export function defaultProject(name, dirs) {
  const lowest = Object.values(projects).filter((p) => !p.archived).sort((a, b) => idNum(a) - idNum(b))[0];
  return lowest || newProject(name, dirs);
}

const send = () => emit({ t: 'projects', projects: Object.values(projects) });
const cleanName = (name, fallback) => clip(String(name || '').trim() || fallback, 60);
const LAYOUT_KEYS = 200;
function cleanLayout(v) {
  const keys = v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : null;
  if (!keys || keys.length > LAYOUT_KEYS || keys.some((k) => !k.startsWith('floss.'))) throw new Error(`A layout is an object of at most ${LAYOUT_KEYS} floss.* keys`);
  return v;
}

// One past the highest order among items: a new or moved one goes last.
export const lastOrder = (items) => 1 + Math.max(-1, ...items.map((x) => x.order).filter(Number.isFinite));
// ids must name every item once; each then gets its place in ids as its order.
export function reorder(items, ids) {
  const all = new Set(items.map((x) => x.id));
  if (!Array.isArray(ids) || ids.length !== all.size || new Set(ids).size !== ids.length || !ids.every((id) => all.has(id))) throw new Error('Send every id once');
  const at = new Map(ids.map((id, i) => [id, i]));
  for (const x of items) x.order = at.get(x.id);
}
// archived is kept only while true, so an unarchived item looks like one never archived.
export function setArchived(x, on) { if (on) x.archived = true; else delete x.archived; }
// Checked before anything changes, so a bad body changes nothing.
export function checkArchived(b) { if ('archived' in b && typeof b.archived !== 'boolean') throw new Error('archived is true or false'); }

export function newProject(name, dirs) {
  const p = { id: `proj-${nextSeq('proj')}`, name: '', dirs: cleanDirs(dirs), layout: null, created: Date.now(), order: lastOrder(Object.values(projects)) };
  p.name = cleanName(name, `Project ${idNum(p)}`);
  projects[p.id] = p;
  send();
  saveProject(p.id);
  return p;
}
// Edit: any of name, dirs, layout, archived. ifEmpty is the page's one-time upload of an old workflow's layout: taken only while the project
// is marked upload (migrated) and has no layout. Any layout saved ends that.
export function editProject(p, b) {
  if ('name' in b && !String(b.name || '').trim()) throw new Error('Write a name first');
  checkArchived(b);
  const dirs = 'dirs' in b ? cleanDirs(b.dirs) : p.dirs;
  const set = 'layout' in b && (!b.ifEmpty || (p.upload && !p.layout));
  const layout = set ? cleanLayout(b.layout) : p.layout;
  if ('name' in b) p.name = cleanName(b.name);
  p.dirs = dirs;
  p.layout = layout;
  if (set) delete p.upload;
  const archiving = b.archived === true && !p.archived;
  if ('archived' in b) setArchived(p, b.archived);
  send();
  saveProject(p.id);
  if (archiving) for (const w of Object.values(workflows)) if (w.project === p.id) queueSummary(w.id);
  return p;
}
// Every project, in the order of ids.
export function orderProjects(ids) {
  reorder(Object.values(projects), ids);
  for (const id of ids) saveProject(id);
  send();
}
// The file goes to trash/ like a deleted workflow's.
export function deleteProject(p) {
  if (Object.values(workflows).some((w) => w.project === p.id)) throw new Error('Project still has workflows');
  flush();
  fs.mkdirSync(TRASH, { recursive: true });
  fs.renameSync(path.join(PROJ_DIR, `${p.id}.json`), path.join(TRASH, `${p.id}-${Date.now()}.json`));
  delete projects[p.id];
  send();
}
