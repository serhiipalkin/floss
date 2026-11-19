import { A, nameOf } from './agents.js';
import { viewOf } from './blocks/docs.js';
import { goTo } from './blocks/graph.js';
import { closeDlg, openDlg } from './dialogs.js';
import { altKey, keyOf, nav } from './dlgnav.js';
import { mapHTML } from './layout.js';
import { addItem, bellCount, emptyPending, newFiles, openAsks } from './notify-pending.js';
import { PH, phasesPaint } from './phases.js';
import { render } from './render.js';
import { on } from './router.js';
import { S, UI, curPhase, inBlock, projOf, setWf } from './state.js';
import { inTabOrder } from './tabs.js';
import { $, esc, isMac, raw } from './util.js';
import { switchWf } from './workflows.js';
import { versions } from './blocks/floating.js';

/* ---------- what needs you, in every workflow: an agent's open ask, a new doc or visual; a bell under the top bar and, in the background, a browser notification ---------- */
// Events are found only from sse.js apply: a hidden tab runs no frames and slow timers, and a notification is for exactly then.
// A snapshot (load, reconnect) sets the baseline and notifies nothing. An item stays until you jump to it; an ask also leaves once it is
// answered (or withdrawn, or its agent archived). Docs and visuals not jumped to, and asks jumped to, are kept in this browser across reloads.
export const pending = emptyPending(); // the workflow and view on screen: block id -> items, as the map marks them
let all = []; // every workflow's items, each with wf (and a doc or visual its view, phase)
const known = new Set(); // asks met since load (open in a snapshot or seen opening): each notifies at most once
const gone = new Set(raw.get('floss.bellGone', [])); // asks jumped to; request ids are unique, so they never come back
let files = raw.get('floss.bellFiles', []); // docs and visuals created and not jumped to: { block, kind, label, key, name }
const keep = () => { raw.set('floss.bellFiles', files); raw.set('floss.bellGone', [...gone]); };
const shown = new Map(); // tag -> the Notification showing it

const tagOf = (it) => it.kind === 'ask' ? `chat:${it.chat}` : `${it.wf}:${it.phase}:${it.block}`;
const attentive = () => !document.hidden && document.hasFocus();
const live = (wf) => { const w = S.workflows.find((x) => x.id === wf); return w && !w.archived; };
const fileOf = (it) => (it.kind === 'doc' ? S.docs : S.visuals).find((v) => v.id === it.key);
function rebuild() {
  all = [];
  for (const it of openAsks(S.agents, UI.arch)) { const a = A(it.chat); if (!gone.has(it.key) && live(a.wf)) all.push({ ...it, wf: a.wf }); }
  for (const it of files) { const v = fileOf(it), a = v && A(v.agent); if (a && live(a.wf)) all.push({ ...it, wf: a.wf, phase: viewOf(v) }); }
  pending.clear();
  for (const it of all) if (it.wf === UI.wf && (it.kind === 'ask' || it.phase === curPhase())) addItem(pending, it.kind === 'ask' ? { ...it, block: inBlock(it.chat) ? `c:${it.chat}` : 'chats' } : it);
  const on = new Set(all.map(tagOf));
  for (const [tag, n] of shown) if (!on.has(tag)) { n.close(); shown.delete(tag); }
}
let painted = ''; // the items the open "Needs you" dialog shows
function bellPaint() {
  const n = bellCount(all), b = $('#bell');
  b.hidden = !n;
  const t = `block${n === 1 ? ' needs' : 's need'} you`;
  b.setAttribute('aria-label', `${n} ${t}`);
  $('#belln').textContent = n; $('#bellt').textContent = t;
  const sig = all.map((it) => it.key).join(' ');
  b.title = `Show the blocks that need you (${isMac ? '⌥' : 'Alt+'}B)`;
  if (sig !== painted && UI.dlg && UI.dlg.kind === 'notify') openDlg(UI.dlg); // a dialog does not follow live updates by itself
  painted = sig;
}
// After every paint: the view may have changed (workflow, phase, layout, archive), and with it what the map marks.
export function notifyPaint() { rebuild(); bellPaint(); }
// Go to an item: its workflow, then (a doc or visual) its view, then its block (an ask: its chat); everything in that block leaves the bell.
// Mark the items picked as seen: they leave the bell, as on a jump.
function clear(pick) {
  for (const x of all) if (pick(x)) { if (x.kind === 'ask') gone.add(x.key); else files = files.filter((f) => f.key !== x.key); }
  keep();
}
export function notifyGo(it) {
  const tag = tagOf(it);
  clear((x) => tagOf(x) === tag);
  if (it.wf !== UI.wf) switchWf(it.wf);
  if (it.kind !== 'ask' && it.phase !== curPhase()) { setWf({ phase: it.phase }); render(true); phasesPaint(); }
  goTo(it.kind === 'ask' ? 'chats' : it.block, it.kind === 'ask' ? it.chat : undefined);
  rebuild(); bellPaint();
}
// Floss's own sound, so it plays for Floss's notifications only (they are silent to Chrome and macOS). Chrome lets a page play audio
// only after a click or key on it, so the context is made, or resumed, on one; a background tab can then play it.
let ac = null;
const unlock = () => { try { ac = ac || new AudioContext(); if (ac.state === 'suspended') ac.resume(); } catch { /* no Web Audio: no sound */ } };
['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, unlock, { capture: true }));
// Each sound: notes of [frequency Hz, start s, length s, wave]. Picked in Settings, kept in this browser.
const SOUNDS = {
  chime: { n: 'Chime', notes: [[880, 0, 0.4, 'sine'], [1320, 0.12, 0.4, 'sine']] },
  ping: { n: 'Ping', notes: [[1568, 0, 0.3, 'sine']] },
  pop: { n: 'Pop', notes: [[440, 0, 0.12, 'triangle']] },
  bell: { n: 'Bell', notes: [[659, 0, 1.2, 'triangle'], [1318, 0, 0.8, 'sine']] },
  rise: { n: 'Rise', notes: [[523, 0, 0.2, 'sine'], [659, 0.1, 0.2, 'sine'], [784, 0.2, 0.35, 'sine']] },
};
let sound = raw.get('floss.sound', 'pop'); // a SOUNDS key, or 'off'
function play(k = sound) {
  const s = SOUNDS[k];
  if (!s || !ac || ac.state !== 'running') return;
  const t = ac.currentTime;
  for (const [f, d, len, wave] of s.notes) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = wave; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.2, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
    o.connect(g).connect(ac.destination);
    o.start(t + d); o.stop(t + d + len + 0.05);
  }
}
// Settings' Notification sound row; picking one plays it.
export const soundHTML = () => `<div class="seg" style="align-self:flex-start" role="group" aria-label="Notification sound">${[...Object.entries(SOUNDS).map(([k, s]) => [k, s.n]), ['off', 'Off']].map(([k, n]) => `<button data-act="sound" data-id="${k}" aria-pressed="${k === sound}">${n}</button>`).join('')}</div>`;
on('sound', (b, id, e) => { sound = id; raw.set('floss.sound', id); play(); return openDlg(UI.dlg); });
// Only while the page is in the background (another tab, or Chrome not in front), and only with permission; the bell has it either way.
// True when a notification was shown.
function notify(it) {
  if (attentive() || !('Notification' in window) || Notification.permission !== 'granted') return false;
  const tag = tagOf(it), a = it.kind === 'ask' && A(it.chat);
  try {
    const n = new Notification('Floss', { body: `${a ? a.title || nameOf(a) : it.name} ${it.label}`, tag, renotify: true, silent: true });
    n.onclick = () => {
      window.focus();
      if (!document.hidden) return notifyGo(it);
      const go = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', go); notifyGo(it); };
      document.addEventListener('visibilitychange', go);
    };
    shown.set(tag, n);
    return true;
  } catch { return false; /* no notifications here (a phone, an unsupported option): the bell still has it */ }
}
function raise(fresh) {
  rebuild();
  let any = false;
  for (const it of fresh) { const p = all.find((x) => x.key === it.key); if (p && notify(p)) any = true; }
  if (any) play(); // once for a batch
  bellPaint();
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
  files.push(...fresh); keep();
  raise(fresh);
}
// On a snapshot, once it is applied: asks open now are bell items, not notifications. What no longer exists is forgotten.
export function notifyReset() {
  const open = openAsks(S.agents).map((it) => it.key);
  open.forEach((k) => known.add(k));
  for (const k of [...gone]) if (!open.includes(k)) gone.delete(k);
  files = files.filter(fileOf); keep();
  notifyPaint();
}

/* ---------- the bell's dialog: a tab per workflow, the view's blocks as a map, those that need you marked; the permission to notify at its top ---------- */
// Permission is read each time it paints: it can change in Chrome's site settings while the page is open.
function permHTML() {
  if (!('Notification' in window) || !window.Notification) return '<p>Notifications aren\'t available in this browser; the bell still shows what needs you.</p>';
  if (Notification.permission === 'default') return '<div class="row" style="flex-wrap:wrap"><button class="pri" data-act="bellperm">Enable notifications</button><span class="muted" style="font-size:12px">Get a notification when Floss is in the background.</span></div>';
  if (Notification.permission === 'denied') return '<p>Chrome is blocking notifications for this page. Allow them in the site settings (the icon left of the address). macOS System Settings &gt; Notifications must also allow Chrome.</p>';
  return '';
}
// One tab per workflow with something waiting (and the one on screen), in the top bar's order; a tab switches the page to that workflow. The one on screen shows
// its view's blocks as a map, those that need you marked; what waits in its other views is listed under it.
const wfLabel = (w) => { const p = projOf(w.id), one = new Set(S.workflows.filter((x) => !x.archived).map((x) => x.project)).size < 2; return esc(one || !p ? w.name : `${p.name} › ${w.name}`); };
export function notifyHTML() {
  const n = (wf) => bellCount(all.filter((it) => it.wf === wf));
  const tabs = inTabOrder(S.workflows, S.projects).filter((w) => w.id === UI.wf || n(w.id)).map((w) => `<button data-act="bellwf" data-id="${esc(w.id)}" aria-pressed="${w.id === UI.wf}">${wfLabel(w)}${n(w.id) ? ` <span class="belln">${n(w.id)}</span>` : ''}</button>`).join('');
  const its = [...pending.values()].flat(), asks = new Set(its.filter((it) => it.kind === 'ask' && it.block === 'chats').map((it) => it.chat));
  const other = all.filter((it) => it.wf === UI.wf && it.kind !== 'ask' && it.phase !== curPhase());
  const otherHTML = other.length ? `<div class="nother"><span class="muted">In other views</span>${other.map((it) => `<button class="ghost" data-act="bellit" data-id="${esc(it.key)}" title="Go to it">${esc(PH[it.phase] ? PH[it.phase].n : '')}: ${esc(it.name)} ${it.label}</button>`).join('')}</div>` : '';
  return `<h2>Needs you</h2>${permHTML()}<div class="seg ntabs" role="group" aria-label="Workflows">${tabs}</div><p>${its.length ? 'Click a marked block to go to it, or move with the arrow keys and press Enter.' : other.length ? 'Nothing on this view.' : 'Nothing needs you in this workflow.'}</p>
    <div class="arrs nmap">${mapHTML({ act: 'bellgo', hot: new Set(pending.keys()), asks })}</div>${otherHTML}<div class="acts">${n(UI.wf) ? '<button data-act="bellclear" title="Mark everything waiting in this workflow as seen">Clear this workflow</button>' : ''}<button class="pri" data-act="dlgx">Done</button></div>`;
}
export const openNotify = (cur) => openDlg({ kind: 'notify', cur });
// Alt+B; the arrows move between the workflow tabs, the blocks, the marked chats and the other views' items. Focus starts on a marked one.
const isNotify = (d) => d.kind === 'notify';
altKey('KeyB', isNotify, openNotify);
nav(isNotify, '#dlg .ntabs button, #dlg .nmap [data-act], #dlg .nother [data-act]', () => $('#dlg .nmap .ask') || $('#dlg .nmap .hot') || $('#dlg .nother [data-act]') || $('#dlg .nmap [data-act]'));

on('bell', (b, id, e) => { return openNotify(); });
on('bellperm', (b, id, e) => { return Notification.requestPermission().then(() => { if (UI.dlg && UI.dlg.kind === 'notify') openDlg(UI.dlg); }); });
// A tab: that workflow, behind the dialog. A listed item in another view: go to it.
on('bellwf', (b, id, e) => { switchWf(id); return openNotify(keyOf(b)); });
on('bellit', (b, id, e) => { const it = all.find((x) => x.key === id); closeDlg(); return it && notifyGo(it); });
// Clear: everything waiting in the workflow on screen, in every view, leaves the bell; the dialog stays open on it.
on('bellclear', (b, id, e) => { clear((x) => x.wf === UI.wf); rebuild(); bellPaint(); return openDlg(UI.dlg); });
// A card: go to its block, through its first item if it has one (clearing it); a marked chat in Chats: to that chat.
on('bellgo', (b, id, e) => {
  const l = pending.get(id) || [], it = b.dataset.chat ? l.find((x) => x.chat === b.dataset.chat) : l[0];
  closeDlg();
  return it ? notifyGo(it) : goTo(id);
});
