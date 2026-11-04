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
  const queued = p.busy;
  if (queued) p.queue.push({ text, item, i: addItem(a, { ...item, text, queued }) });
  else write(a, text, item);
  save(a.wf);
  return { queued };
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
