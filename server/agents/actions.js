// What the page and other agents ask for: new agents, forked sub-agents, agent-to-agent messages.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { deliver, saveImages } from './delivery.js';
import { clip } from './labels.js';
import { spawnAgent } from './process.js';
import { DEFAULT_MODEL, MODELS } from '../config.js';
import { emit } from '../http/sse.js';
import { newAgent, touch } from '../store/items.js';
import { save } from '../store/persist.js';
import { agents, links, prefs, workflows, nextSeq } from '../store/state.js';
import { useTemplates } from '../templates/templates.js';

export const pickModel = (m, d = DEFAULT_MODEL) => (MODELS.includes(m) || prefs.models.some((x) => x.value === m) ? m : d);
export function createTop({ task, model, wf, images, tpls: tids }) {
  if (!workflows[wf]) throw new Error('Pick a workflow first');
  const imgs = saveImages(images), t = useTemplates(tids, wf); // before spawning, so a bad image or template leaves no agent behind
  // phase: the view it was started on; the page lists its docs and visuals on that view.
  const a = newAgent({ id: `agent-${nextSeq('agent')}`, kind: 'top', wf, parent: null, phase: workflows[wf].phase || 0, title: clip(task, 80), task, model: pickModel(model) });
  spawnAgent(a);
  deliver(a, `[Floss: you are ${a.id}. Other agents may message you; reach them with the floss tools list_agents and send_to.]\n\n${t.text}${task}`, { k: 'user', from: 'you', shown: task, ...(imgs.length && { imgs }), ...(t.tpls.length && { tpls: t.tpls }) });
  return a;
}
export function createFork(parent, { task, model }) {
  if (!parent || parent.kind === 'builtin') throw new Error('Only agents started here can have forked sub-agents');
  if (!parent.sessionId) throw new Error(`${parent.id} has no session yet`);
  const a = newAgent({ id: `agent-${nextSeq('agent')}`, kind: 'fork', wf: parent.wf, parent: parent.id, title: clip(task, 80), task, model: pickModel(model, parent.model), forkedFrom: parent.sessionId });
  spawnAgent(a, { fork: parent.sessionId });
  deliver(a, `You are ${a.id}, a sub-agent of ${parent.id}, forked from its conversation so you share its context so far. You are not ${parent.id}. Do this task and reply with a concise result; your final reply is sent to ${parent.id} automatically.\n\nTask: ${task}`, { k: 'user', from: 'you', shown: task });
  return a;
}
// Opens a Claude Code session that was not started here (`claude --resume <id>`) as a chat: the CLI finds a session by the folder it
// ran in, so that folder is read from the session file. The chat starts empty; the agent still has the whole conversation.
export function openSession({ wf, sessionId }) {
  if (!workflows[wf]) throw new Error('Pick a workflow first');
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(sessionId)) throw new Error('That is not a session id');
  const used = Object.values(agents).find((x) => x.sessionId === sessionId);
  if (used) throw new Error(`${used.id} already has that session`);
  const root = path.join(os.homedir(), '.claude', 'projects'), dir = fs.existsSync(root) && fs.readdirSync(root).find((d) => fs.existsSync(path.join(root, d, `${sessionId}.jsonl`)));
  if (!dir) throw new Error('No session with that id in ~/.claude/projects');
  let cwd = null;
  for (const line of fs.readFileSync(path.join(root, dir, `${sessionId}.jsonl`), 'utf8').split('\n')) {
    try { cwd = JSON.parse(line).cwd; } catch {}
    if (cwd) break;
  }
  if (!cwd || !fs.existsSync(cwd)) throw new Error(`The folder of that session is gone: ${cwd || 'unknown'}`);
  const a = newAgent({ id: `agent-${nextSeq('agent')}`, kind: 'top', wf, parent: null, phase: workflows[wf].phase || 0, title: `Session ${sessionId.slice(0, 8)}`, task: '', model: DEFAULT_MODEL, sessionId, cwd, dirs: [] });
  spawnAgent(a, { resume: true });
  deliver(a, `[Floss: you are ${a.id}. Other agents may message you; reach them with the floss tools list_agents and send_to.]\n\nThis conversation was reopened in Floss. Reply "Resumed." only.`, { k: 'user', from: 'you', shown: `Resume session ${sessionId}` });
  return a;
}
export function relay({ from, to, text }) {
  const src = agents[from], dst = agents[to];
  if (!dst || dst.kind === 'builtin') throw Object.assign(new Error(`No agent named "${to}". Call list_agents for the names.`), { code: 404 });
  if (to === from) throw Object.assign(new Error('That is you.'), { code: 400 });
  // Any agent named reaches; list_agents shows only the caller's workflow. From elsewhere, the message says which workflow.
  const away = src && src.wf !== dst.wf && workflows[src.wf];
  let l = links.find((x) => x.from === from && x.to === to);
  if (!l) links.push((l = { from, to, n: 0 }));
  l.n++;
  emit({ t: 'links', links });
  save(dst.wf);
  if (away) save(src.wf);
  return deliver(dst, `Message from ${src ? src.id : from}${away ? ` (workflow "${away.name}")` : ''}: ${text}`, { k: 'msg', from, via: 'send_to' });
}
export function connect(a, { to, text }) {
  const other = agents[to];
  if (!other || other.kind === 'builtin' || to === a.id) throw new Error('Pick another agent started here');
  if (other.wf !== a.wf) throw new Error(`${other.id} is in another workflow`);
  return deliver(a, `Please coordinate with ${other.id} (${other.title}). Message it with the floss send_to tool, agent "${other.id}". ${text}`, { k: 'user', from: 'you', shown: `Coordinate with ${other.id}: ${text}`, connect: other.id });
}
// Moves a top agent to another workflow with its forks and built-in sub-agents (a family stays in one workflow, as list_agents and
// Connect only reach agents in the same one). They keep their folders and sessions; links to agents left behind are kept.
export function moveAgent(a, wf) {
  if (a.kind !== 'top') throw Object.assign(new Error(`Move ${a.kind === 'fork' ? a.parent : a.owner}; its sub-agents go with it`), { code: 400 });
  if (!Object.hasOwn(workflows, wf)) throw Object.assign(new Error('No such workflow'), { code: 400 });
  const from = a.wf, fam = new Set([a.id]);
  for (let n = 0; n !== fam.size;) { n = fam.size; for (const x of Object.values(agents)) if (fam.has(x.parent) || fam.has(x.owner)) fam.add(x.id); }
  if (from === wf) return {};
  for (const id of fam) { agents[id].wf = wf; touch(agents[id]); }
  if (workflows[from]) workflows[from].openChats = workflows[from].openChats.filter((id) => !fam.has(id));
  emit({ t: 'workflows', workflows: Object.values(workflows) });
  save(from); save(wf);
  return {};
}
