// Messages into agents: written to stdin when idle, queued while busy, and a stopped agent is resumed first.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnAgent } from './process.js';
import { pocLine } from './reducer.js';
import { IMG_DIR, IMG_MAX, IMG_TYPES } from '../config.js';
import { addItem, touch, updItem } from '../store/items.js';
import { save } from '../store/persist.js';
import { agents, flags, procs, waiting } from '../store/state.js';

// Attached images, given as { type, data (base64) }, are saved once under images/ by content hash; returns their file names.
export function saveImages(list) {
  if (!Array.isArray(list)) return [];
  return list.map((im) => {
    const ext = IMG_TYPES[im && im.type];
    if (!ext) throw new Error('Attach a PNG, JPEG, GIF or WebP image');
    const buf = Buffer.from(String(im.data || ''), 'base64');
    if (!buf.length) throw new Error('An attached image is empty');
    if (buf.length > IMG_MAX) throw new Error('Each image must be 5 MB or smaller');
    const name = `${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32)}.${ext}`;
    const file = path.join(IMG_DIR, name);
    if (!fs.existsSync(file)) fs.writeFileSync(file, buf);
    return name;
  });
}
export const imgType = (name) => Object.keys(IMG_TYPES).find((t) => name.endsWith('.' + IMG_TYPES[t]));
// Message content: plain text, or image blocks followed by the text when images are attached (item.imgs).
export function content(text, imgs) {
  if (!imgs || !imgs.length) return text;
  const blocks = imgs.map((n) => ({ type: 'image', source: { type: 'base64', media_type: imgType(n), data: fs.readFileSync(path.join(IMG_DIR, n)).toString('base64') } }));
  return text ? [...blocks, { type: 'text', text }] : blocks;
}
// Write to stdin; the stdin log line adds the chat item, so a replay shows exactly what was sent and by whom.
// The log line keeps only the image file names, not their data.
export function write(a, text, item) {
  const p = procs[a.id];
  p.child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: content(text, item.imgs) } }) + '\n');
  pocLine(a, p, { type: 'poc', subtype: 'stdin', text, item, at: Date.now() });
  save(a.wf);
}
// Deliver a user-role message into an agent's stdin, or queue it until its turn (and background work) ends.
// A stopped agent is resumed first. `item` is how the chat shows it: { k, from, via, shown, connect }.
export function deliver(a, text, item) {
  if (!procs[a.id]) resumeAgent(a);
  const p = procs[a.id];
  const queued = p.busy && !a.waitBg; // waiting only for background tasks, the CLI takes it now
  if (queued) p.queue.push({ text, item, i: addItem(a, { ...item, text, queued }) });
  else write(a, text, item);
  save(a.wf);
  return { queued };
}
// Up in the composer, as in Claude Code: your messages still waiting for a turn come back out of the queue to be edited.
// Messages from agents stay queued. Returns what each said, its images and visual templates, oldest first.
export function unqueue(a) {
  const mine = (q) => q.item.k === 'user' && q.item.from === 'you', p = procs[a.id], out = [];
  for (const l of [p && p.queue, waiting[a.id]]) {
    if (!l) continue;
    for (const q of l.filter(mine)) {
      if (q.i != null) { a.items[q.i].queued = false; a.items[q.i].pulled = true; updItem(a, q.i); }
      out.push({ text: q.item.tpls ? q.item.shown : q.text, imgs: q.item.imgs || [], tpls: (q.item.tpls || []).map((t) => t.id) });
    }
    const rest = l.filter((q) => !mine(q));
    l.splice(0, l.length, ...rest);
  }
  if (out.length) save(a.wf);
  return out;
}
// "Send now" on a queued message, as Claude Code does with what you type while it works: written to stdin mid-turn, the CLI
// reads it at the agent's next step (after the running tool), or in a turn of its own if the turn ends first. Its echo
// (--replay-user-messages, onEvent) is where the chat shows it. A slash command has no such echo (a local one like /mcp runs
// with none, a skill's echo is its expanded <command-name> form), so it would keep the agent busy for good: it waits for its turn.
const isSlash = (text) => /^\/\S/.test(String(text || '').trim());
export function sendNow(a, i) {
  const p = procs[a.id], n = p ? p.queue.findIndex((q) => q.i === i) : -1;
  if (n < 0) throw new Error('That message is no longer queued');
  if (isSlash(p.queue[n].text)) throw new Error('A slash command runs after this turn; it cannot be sent now');
  const [q] = p.queue.splice(n, 1);
  a.items[i].queued = false; a.items[i].moved = true; updItem(a, i);
  p.child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: content(q.text, q.item.imgs) } }) + '\n');
  pocLine(a, p, { type: 'poc', subtype: 'early', text: q.text, item: q.item, at: Date.now() });
  save(a.wf);
  return { ok: true };
}
export function next(a, p) {
  const n = p.queue.shift();
  if (!n) return;
  // Move the message to where it is actually read: hide the queued copy, the stdin line appends it again.
  if (n.i != null) { a.items[n.i].queued = false; a.items[n.i].moved = true; updItem(a, n.i); }
  write(a, n.text, { ...n.item, wasQueued: true });
}
export function markIdle(a) {
  a.status = 'waiting';
  a.activity = 'Waiting for a message';
  touch(a);
}
// Live only: on replay p.fx.onIdle is markIdle, since results and queued messages were delivered when it ran (they are in the targets' logs).
export function onIdle(a, p) {
  markIdle(a);
  // A forked sub-agent's turn result goes back to its parent (resumed if stopped), like a built-in sub-agent's tool_result.
  if (a.kind === 'fork' && p.lastResult != null && agents[a.parent]) {
    const text = `Result from sub-agent ${a.id}: ${p.lastResult}`;
    p.lastResult = null;
    try { deliver(agents[a.parent], text, { k: 'msg', from: a.id, via: 'result' }); }
    catch (e) { addItem(a, { k: 'note', text: `Result not delivered to ${a.parent}: ${e.message}` }); }
  }
  next(a, p);
}
// A stopped agent comes back with `claude --resume <its session>`: same model, tools and the folders it started with.
export function resumeAgent(a) {
  if (a.kind === 'builtin') throw new Error(`Started by ${a.owner}; message it through its parent`);
  if (!a.sessionId) throw new Error(`${a.id} has no saved session to resume`);
  if (flags.closing) throw new Error('The server is shutting down');
  spawnAgent(a, { resume: true });
  const p = procs[a.id];
  p.queue = waiting[a.id] || [];
  delete waiting[a.id];
  next(a, p);
}
// answers (AskUserQuestion: question text -> the picked labels, comma-separated, or your own text) go back in the tool's input.
export function permit(a, rid, allow, always, answers) {
  const p = procs[a.id], q = p && p.asks && p.asks[rid];
  if (!q) throw new Error('That request is no longer waiting for an answer');
  const input = answers ? { ...q.input, answers } : q.input;
  const response = allow ? { behavior: 'allow', updatedInput: input, ...(always && q.sugg ? { updatedPermissions: q.sugg } : {}) } : { behavior: 'deny', message: q.input && Array.isArray(q.input.questions) ? 'The user chose not to answer in Floss' : 'The user denied this in Floss' };
  p.child.stdin.write(JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: rid, response } }) + '\n');
  pocLine(a, p, { type: 'poc', subtype: 'permit', rid, state: !allow ? 'denied' : answers ? 'answered' : always && q.sugg ? 'always' : 'allowed', ...(allow && answers ? { answers } : {}), at: Date.now() });
}
