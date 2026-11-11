// What the page and other agents ask for: new agents, forked sub-agents, agent-to-agent messages.
import { deliver, saveImages } from './delivery.js';
import { clip } from './labels.js';
import { spawnAgent } from './process.js';
import { DEFAULT_MODEL, MODELS } from '../config.js';
import { emit } from '../http/sse.js';
import { newAgent } from '../store/items.js';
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
export function relay({ from, to, text }) {
  const src = agents[from], dst = agents[to];
  if (!dst || dst.kind === 'builtin') throw Object.assign(new Error(`No agent named "${to}". Call list_agents for the names.`), { code: 404 });
  if (to === from) throw Object.assign(new Error('That is you.'), { code: 400 });
  if (src && src.wf !== dst.wf) throw Object.assign(new Error(`${to} is in another workflow.`), { code: 403 });
  let l = links.find((x) => x.from === from && x.to === to);
  if (!l) links.push((l = { from, to, n: 0 }));
  l.n++;
  emit({ t: 'links', links });
  save(dst.wf);
  return deliver(dst, `Message from ${src ? src.id : from}: ${text}`, { k: 'msg', from, via: 'send_to' });
}
export function connect(a, { to, text }) {
  const other = agents[to];
  if (!other || other.kind === 'builtin' || to === a.id) throw new Error('Pick another agent started here');
  if (other.wf !== a.wf) throw new Error(`${other.id} is in another workflow`);
  return deliver(a, `Please coordinate with ${other.id} (${other.title}). Message it with the floss send_to tool, agent "${other.id}". ${text}`, { k: 'user', from: 'you', shown: `Coordinate with ${other.id}: ${text}`, connect: other.id });
}
