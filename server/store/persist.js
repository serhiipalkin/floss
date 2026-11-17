// Workflow files: written on every metadata change, debounced, atomically (tmp file + rename). Chats are not stored: they come back from the logs.
import fs from 'node:fs';
import path from 'node:path';
import { HOME, WF_DIR, PROJ_DIR } from '../config.js';
import { agents, procs, links, workflows, projects, waiting, flags, seqs } from './state.js';

export const FIELDS = ['id', 'kind', 'wf', 'parent', 'owner', 'toolUseId', 'subtype', 'prompt', 'sessionId', 'forkedFrom', 'model', 'effort', 'permMode', 'cwd', 'dirs', 'title', 'task', 'phase', 'created', 'usage'];
const dirty = new Set(), dirtyProj = new Set();
let saveTimer = null;
export function save(wf) {
  if (flags.replaying || !workflows[wf]) return;
  dirty.add(wf);
  if (!saveTimer) saveTimer = setTimeout(flush, 200);
}
export function saveProject(id) {
  if (flags.replaying || !projects[id]) return;
  dirtyProj.add(id);
  if (!saveTimer) saveTimer = setTimeout(flush, 200);
}
export function writeAtomic(file, v) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(v, null, 1));
  fs.renameSync(tmp, file);
}
export function wfFile(w) {
  const mine = Object.values(agents).filter((a) => a.wf === w.id), ids = new Set(mine.map((a) => a.id));
  return {
    ...w,
    agents: mine.map((a) => Object.fromEntries(FIELDS.filter((k) => a[k] !== undefined).map((k) => [k, a[k]]))),
    links: links.filter((l) => ids.has(l.from) || ids.has(l.to)),
    // Messages accepted but not yet written to a process: queued behind a busy turn, or waiting for a stopped agent.
    pending: mine.flatMap((a) => [...(procs[a.id] ? procs[a.id].queue : []), ...(waiting[a.id] || [])].map((q) => ({ agent: a.id, text: q.text, item: q.item }))),
  };
}
export function flush() {
  clearTimeout(saveTimer); saveTimer = null;
  for (const id of dirty) if (workflows[id]) writeAtomic(path.join(WF_DIR, `${id}.json`), wfFile(workflows[id]));
  dirty.clear();
  for (const id of dirtyProj) if (projects[id]) writeAtomic(path.join(PROJ_DIR, `${id}.json`), projects[id]);
  dirtyProj.clear();
  writeAtomic(path.join(HOME, 'index.json'), { wfSeq: seqs.wf, agentSeq: seqs.agent, projSeq: seqs.proj });
}
// ---------- restore ----------
// Workflows and agents come back from their files, stopped; each agent's chat is rebuilt by running its log through the
// same handlers with replaying on. Built-in sub-agents are rebuilt from their parent's log.
export const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
