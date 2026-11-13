// Restore on start: workflows and agents come back from their files, stopped; each agent's chat is rebuilt by running its log
// through the same handlers with replaying on. Built-in sub-agents are rebuilt from their parent's log.
import fs from 'node:fs';
import path from 'node:path';
import { HOME, WF_DIR, PROJ_DIR, logPath } from '../config.js';
import { agents, links, workflows, projects, waiting, flags, seqs, owned } from './state.js';
import { save, readJSON } from './persist.js';
import { addItem } from './items.js';

// The log handlers come from agents/ (passed in, so the store never imports the agent code): onLine replays one line,
// asksEnd closes permission prompts left open; pickHue colors workflows saved before colors existed; fx: the reducer's side effects
// for replay, which deliver nothing.
export function restore({ onLine, asksEnd, pickHue, fx }) {
  const dropped = new Set();
  const idx = readJSON(path.join(HOME, 'index.json')) || {};
  seqs.wf = idx.wfSeq || 0; seqs.agent = idx.agentSeq || 0; seqs.proj = idx.projSeq || 0;
  for (const f of fs.existsSync(PROJ_DIR) ? fs.readdirSync(PROJ_DIR).filter((x) => x.endsWith('.json')) : []) {
    const p = readJSON(path.join(PROJ_DIR, f));
    if (!p || !p.id) { console.error(`Skipping unreadable ${f}`); continue; }
    projects[p.id] = p;
  }
  for (const f of fs.readdirSync(WF_DIR).filter((x) => x.endsWith('.json'))) {
    const w = readJSON(path.join(WF_DIR, f));
    if (!w || !w.id) { console.error(`Skipping unreadable ${f}`); continue; }
    const { agents: list = [], links: ls = [], pending = [], ...meta } = w;
    workflows[w.id] = { phase: 0, openChats: [], ...meta };
    for (const r of list) agents[r.id] = { ...r, status: r.kind === 'builtin' ? 'working' : 'stopped', activity: 'Stopped', items: [] };
    for (const l of ls) if (!links.some((x) => x.from === l.from && x.to === l.to)) links.push(l);
    for (const q of pending) (waiting[q.agent] ||= []).push({ text: q.text, item: q.item });
  }
  // Keep the counters ahead of every id on disk, in case index.json is older than a workflow file.
  for (const id of Object.keys(workflows)) seqs.wf = Math.max(seqs.wf, +(id.match(/^wf-(\d+)$/) || [0, 0])[1]);
  for (const id of Object.keys(projects)) seqs.proj = Math.max(seqs.proj, +(id.match(/^proj-(\d+)$/) || [0, 0])[1]);
  for (const id of Object.keys(agents)) seqs.agent = Math.max(seqs.agent, +(id.match(/^agent-(\d+)$/) || [0, 0])[1]);
  // Workflows saved before colors existed get one now, oldest first.
  for (const w of Object.values(workflows).sort((a, b) => a.created - b.created)) if (!Number.isFinite(w.hue)) { w.hue = pickHue(); save(w.id); }
  flags.replaying = true;
  const claimed = new Set();
  for (const a of owned().sort((x, y) => x.created - y.created)) {
    const p = { replay: true, fx, busy: false, bg: [], queue: [], tools: {}, subs: {}, lastResult: null };
    let lines;
    try { lines = fs.readFileSync(logPath(a.id), 'utf8').split('\n').filter(Boolean); }
    catch { a.noHistory = true; addItem(a, { k: 'note', text: 'History not found' }); continue; }
    for (const line of lines) onLine(a, p, line);
    asksEnd(a, p); // a prompt its process can no longer get an answer to
    for (const id of Object.values(p.subs)) claimed.add(id);
    flags.clock = null;
  }
  // A built-in sub-agent its parent's log no longer produces (a Bash command saved as one by an older server) is dropped.
  for (const a of Object.values(agents)) {
    if (a.kind !== 'builtin' || claimed.has(a.id) || !agents[a.owner] || agents[a.owner].noHistory) continue;
    delete agents[a.id];
    const w = workflows[a.wf];
    if (w) { w.openChats = w.openChats.filter((id) => id !== a.id); dropped.add(a.wf); }
  }
  for (const a of Object.values(agents)) {
    delete a.turn; // nothing runs until a message resumes it
    if (a.kind !== 'builtin') { a.status = 'stopped'; a.activity = a.noHistory ? 'History not found' : 'Stopped · a message resumes it'; }
    else if (a.status === 'working') { a.status = 'stopped'; a.activity = 'Stopped with its parent'; }
  }
  for (const [id, list] of Object.entries(waiting)) {
    if (!agents[id]) { delete waiting[id]; continue; }
    for (const q of list) q.i = addItem(agents[id], { ...q.item, text: q.text, queued: true });
  }
  flags.replaying = false;
  for (const wf of dropped) save(wf);
}
