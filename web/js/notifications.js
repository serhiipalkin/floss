import { A, nameOf } from './agents.js';
import { wfFiles } from './blocks/docs.js';
import { latest, marked, versions } from './blocks/floating.js';
import { goTo } from './blocks/graph.js';
import { addItem, emptyPending, newFiles, openAsks } from './notify-pending.js';
import { S, UI, inBlock, inWf } from './state.js';
import { $ } from './util.js';

/* ---------- what needs you: an agent's open ask, a new doc or visual; a bell in the top bar and, in the background, a browser notification ---------- */
// Events are found only from sse.js apply: a hidden tab runs no frames and slow timers, and a notification is for exactly then.
// A snapshot (load, reconnect) sets the baseline and notifies nothing. Pending is rebuilt from S and the view each time, so a switch of
// workflow, phase, layout or archive moves or drops items; an item clears when its ask closes, or for good once its block is seen or jumped to.
export const pending = emptyPending();
const known = new Set(); // asks met since load (open in a snapshot or seen opening): each notifies at most once
const gone = new Set(); // keys seen on screen or jumped to; ask and file ids are unique per event, so they never come back
let files = []; // docs and visuals created since load and not yet seen, as items; pending while their block lists them
const shown = new Map(); // tag -> the Notification showing it
const onScreen = new Set(); // block ids any part of which is in the viewport

const tagOf = (it) => it.kind === 'ask' ? `chat:${it.chat}` : it.block;
const attentive = () => !document.hidden && document.hasFocus();
// As the block lists it: a visual's newest version stands for all of them.
const listed = (blk, id) => { const v = blk === 'vis' && S.visuals.find((x) => x.id === id), ids = wfFiles(blk).filter((x) => !marked(UI.varch, x.id)).map((x) => x.id); return ids.includes(v ? latest(v).id : id); };
function rebuild() {
  pending.clear();
  for (const it of openAsks(S.agents, UI.arch)) if (inWf(A(it.chat)) && !gone.has(it.key)) addItem(pending, { ...it, block: inBlock(it.chat) ? `c:${it.chat}` : 'chats' });
  files = files.filter((it) => !gone.has(it.key));
  for (const it of files) if (listed(it.block, it.key)) addItem(pending, it);
  const live = new Set([...pending.values()].flat().map(tagOf));
  for (const [tag, n] of shown) if (!live.has(tag)) { n.close(); shown.delete(tag); }
}
// Seen: the page is in front and the item's block shows on screen, open; an ask in Chats needs its chat open there.
const seen = (it) => onScreen.has(it.block) && !UI.coll[it.block] && (it.block !== 'chats' || !!$(`#chats [data-col="${CSS.escape(it.chat)}"]`));
function sweep() {
  if (!attentive()) return;
  const l = [...pending.values()].flat().filter(seen);
  l.forEach((it) => gone.add(it.key));
  if (l.length) rebuild();
}
function bellPaint() {
  const n = pending.size, b = $('#bell');
  b.hidden = !n;
  b.setAttribute('aria-label', `${n} block${n === 1 ? ' needs' : 's need'} you`);
  $('#belln').textContent = n;
}
const io = new IntersectionObserver((es) => { for (const e of es) e.isIntersecting ? onScreen.add(e.target.dataset.blk) : onScreen.delete(e.target.dataset.blk); sweep(); bellPaint(); });
// After every paint: blocks come and go (a chat moved to its own block), and the view may have changed.
export function notifyPaint() {
  document.querySelectorAll('#live [data-blk]').forEach((b) => io.observe(b));
  rebuild(); sweep(); bellPaint();
}
// Go to an item's block (an ask: its chat) and clear what it was showing.
export function notifyGo(it) {
  goTo(it.kind === 'ask' ? 'chats' : it.block, it.kind === 'ask' ? it.chat : undefined);
  const tag = tagOf(it);
  for (const x of [...pending.values()].flat()) if (tagOf(x) === tag) gone.add(x.key);
  rebuild(); bellPaint();
}
// Only while the page is in the background (another tab, or Chrome not in front), and only with permission; the bell has it either way.
function notify(it) {
  if (attentive() || !('Notification' in window) || Notification.permission !== 'granted') return;
  const tag = tagOf(it), a = it.kind === 'ask' && A(it.chat);
  try {
    const n = new Notification('Floss', { body: `${a ? a.title || nameOf(a) : it.name} ${it.label}`, tag, renotify: true });
    n.onclick = () => {
      window.focus();
      if (!document.hidden) return notifyGo(it);
      const go = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', go); notifyGo(it); };
      document.addEventListener('visibilitychange', go);
    };
    shown.set(tag, n);
  } catch { /* no notifications here (a phone, an unsupported option): the bell still has it */ }
}
const isPending = (key) => [...pending.values()].flat().find((x) => x.key === key);
function raise(fresh) {
  rebuild();
  for (const it of fresh) { const p = isPending(it.key); if (p) notify(p); }
  sweep(); bellPaint();
}
// After an agent, item or items patch: an ask not met before is new; one answered or gone drops out.
export function notifyAsks() {
  const fresh = openAsks(S.agents).filter((it) => !known.has(it.key));
  fresh.forEach((it) => known.add(it.key));
  raise(fresh);
}
// After a docs or visuals patch: a file id not in the previous list is created; a new version of a known visual is not.
export function notifySeen(prev, next) {
  const fresh = [];
  for (const [kind, blk, k] of [['doc', 'docs', 'docs'], ['visual', 'vis', 'visuals']]) {
    if (prev[k] === next[k]) continue;
    for (const id of newFiles(prev[k].map((v) => v.id), next[k].map((v) => v.id))) {
      const v = next[k].find((x) => x.id === id);
      if (kind === 'visual' && versions(v, prev[k]).length) continue;
      fresh.push({ block: blk, kind, label: 'created', key: id, name: v.title || v.path });
    }
  }
  files.push(...fresh);
  raise(fresh);
}
// On a snapshot, once it is applied: asks open now are bell items, not notifications.
export function notifyReset() {
  openAsks(S.agents).forEach((it) => known.add(it.key));
  notifyPaint();
}
// Coming back to the page: what is on screen now counts as seen.
document.addEventListener('visibilitychange', () => { sweep(); bellPaint(); });
addEventListener('focus', () => { sweep(); bellPaint(); });
