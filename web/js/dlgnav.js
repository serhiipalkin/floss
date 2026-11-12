import { closeDlg } from './dialogs.js';
import { nearest } from './nearest.js';
import { UI } from './state.js';

/* ---------- the keyboard in a dialog of cards ("Needs you", Arrange blocks, Arrange chats): the arrows move to the nearest card that way,
   Enter or Space goes there; an Alt key opens and closes each ---------- */
// A dialog kind registers its targets (a selector) and where focus starts (start() -> element or null; else the first target).
// With digits, the first nine targets carry their number at the top right, and pressing it goes there.
// The focused one is kept across repaints as UI.dlg.cur; openDlg calls navFocus after each paint.
const navs = [];
export const nav = (is, sel, start = () => null, digits = false) => navs.push({ is, sel, start, digits });
const navOf = () => UI.dlg && navs.find((n) => n.is(UI.dlg));
const targets = (n) => [...document.querySelectorAll(n.sel)];
export const keyOf = (t) => `${t.dataset.act}|${t.dataset.id}|${t.dataset.chat || ''}`;
export function navFocus() {
  const n = navOf(); if (!n) return;
  const l = targets(n), t = l.find((x) => keyOf(x) === UI.dlg.cur) || n.start() || l[0];
  if (n.digits) l.slice(0, 9).forEach((x, i) => x.insertAdjacentHTML('beforeend', `<kbd class="cardn" aria-hidden="true">${i + 1}</kbd>`));
  if (t) { t.focus(); UI.dlg.cur = keyOf(t); }
}
// Alt+key (by e.code: on a Mac, Option changes the key typed) opens the dialog when none is open, and closes it when it is the one open.
const keys = [];
export const altKey = (code, is, open) => keys.push({ code, is, open });
document.addEventListener('focusin', (e) => { const n = navOf(); if (n && targets(n).includes(e.target)) UI.dlg.cur = keyOf(e.target); }); // Tab moves it too
const DIRS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const box = (t) => { const r = t.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
document.addEventListener('keydown', (e) => {
  const k = e.altKey && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.isComposing && keys.find((x) => x.code === e.code);
  if (k && UI.dlg && k.is(UI.dlg)) { e.preventDefault(); return closeDlg(); }
  if (k && !UI.dlg) { e.preventDefault(); return k.open(); }
  const n = navOf();
  if (!n || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const l = targets(n), at = l.indexOf(document.activeElement);
  const typing = at < 0 && document.activeElement && document.activeElement.closest('#dlg') && document.activeElement.matches('input, textarea, select');
  if (n.digits && /^[1-9]$/.test(e.key) && !typing) { const t = l[e.key - 1]; if (t) { e.preventDefault(); t.click(); } return; }
  if (DIRS[e.key]) {
    if (typing) return;
    e.preventDefault();
    if (at < 0) return navFocus();
    const t = l[nearest(box(l[at]), l.map(box), DIRS[e.key])];
    if (t) t.focus();
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && at >= 0 && l[at].tagName !== 'BUTTON') { e.preventDefault(); l[at].click(); }
});
