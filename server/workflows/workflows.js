// Workflows: a name, folders and a color; each holds its agents, chats and views.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { clip } from '../agents/labels.js';
import { TPL_WF, TRASH, WF_DIR, logPath } from '../config.js';
import { snapshot } from '../http/snapshot.js';
import { emit } from '../http/sse.js';
import { flush, save } from '../store/persist.js';
import { cleanDirs, defaultProject, existingDirs, lastOrder } from '../projects/projects.js';
import { agents, links, procs, projects, seqs, waiting, workflows, nextSeq } from '../store/state.js';

// The hue (of 24, 15° apart) farthest from every other workflow's, so each top bar stands apart from the rest.
export function pickHue() {
  const used = Object.values(workflows).map((w) => w.hue).filter(Number.isFinite), gap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  let best = 195, far = -1;
  for (let h = 195; h < 195 + 360; h += 15) { const d = Math.min(360, ...used.map((u) => gap(h % 360, u))); if (d > far) { far = d; best = h % 360; } }
  return best;
}
export const okHue = (h) => Number.isInteger(h) && h >= 0 && h < 360;
// project: an id; without one the workflow joins the default project. Omitted dirs copy the project's folders that still exist.
export function newWorkflow(name, dirs, hue, project) {
  if (project != null && !Object.hasOwn(projects, project)) throw new Error('No such project');
  const wfName = clip(String(name || '').trim() || `Workflow ${seqs.wf + 1}`, 60), own = dirs === undefined ? undefined : cleanDirs(dirs);
  const p = project != null ? projects[project] : defaultProject(wfName, own || []);
  const order = lastOrder(Object.values(workflows).filter((x) => x.project === p.id));
  const w = { id: `wf-${nextSeq('wf')}`, name: wfName, dirs: own || existingDirs(p), project: p.id, created: Date.now(), phase: 0, openChats: [], hue: okHue(hue) ? hue : pickHue(), order };
  workflows[w.id] = w;
  emit({ t: 'workflows', workflows: Object.values(workflows) });
  save(w.id);
  return w;
}
// Stops the workflow's processes and moves its file and its agents' logs to trash/. Claude Code's own sessions stay.
export function deleteWorkflow(w) {
  flush();
  const mine = Object.values(agents).filter((a) => a.wf === w.id), ids = new Set(mine.map((a) => a.id));
  for (const a of mine) { a.gone = true; const p = procs[a.id]; if (p) { p.stopped = 'delete'; p.child.kill('SIGTERM'); } }
  const dir = path.join(TRASH, `${w.id}-${Date.now()}`);
  fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
  const move = (from, to) => { try { fs.renameSync(from, to); } catch (e) { if (e.code !== 'ENOENT') throw e; } };
  move(path.join(WF_DIR, `${w.id}.json`), path.join(dir, `${w.id}.json`));
  move(path.join(TPL_WF, w.id), path.join(dir, 'templates'));
  for (const a of mine) { if (a.kind !== 'builtin') move(logPath(a.id), path.join(dir, 'logs', `${a.id}.jsonl`)); delete agents[a.id]; delete waiting[a.id]; }
  for (let i = links.length - 1; i >= 0; i--) if (ids.has(links[i].from) || ids.has(links[i].to)) links.splice(i, 1);
  delete workflows[w.id];
  if (!Object.keys(workflows).length) newWorkflow('First workflow');
  emit(snapshot());
  flush();
  return { trash: dir };
}
// Native folder picker. Browsers never reveal a folder's real path, so the server opens the OS dialog (macOS only).
export function pickFolders() {
  if (process.platform !== 'darwin') return Promise.reject(Object.assign(new Error('The folder dialog only works on macOS here; type the path instead'), { code: 501 }));
  const script = ['activate', 'set fs to choose folder with prompt "Folders this workflow\'s agents can read" with multiple selections allowed',
    'set out to ""', 'repeat with f in fs', 'set out to out & POSIX path of f & linefeed', 'end repeat', 'return out'];
  return new Promise((resolve, reject) => {
    execFile('osascript', script.flatMap((l) => ['-e', l]), (err, stdout, stderr) => {
      if (err) return /-128/.test(stderr) || err.killed || err.signal ? resolve([]) : reject(new Error('Folder dialog failed: ' + clip(stderr || err.message, 200)));
      resolve(stdout.split('\n').map((x) => x.trim().replace(/\/$/, '')).filter(Boolean));
    });
  });
}
