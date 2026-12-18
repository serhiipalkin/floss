import { setChatH } from './blocks/chats.js';
import { VF } from './blocks/floating.js';
import { colPx, colWidths, moveSplit, wKey } from './layout.js';
import { UI } from './state.js';
import { $, store } from './util.js';

document.addEventListener('dblclick', (e) => { if (e.target.matches('.chgrip')) setChatH(480, true); if (e.target.matches('.csplit')) colWidths(+e.target.dataset.r, null, true); });
// Drag listeners sit on the document because a re-render can replace the grip mid-drag.
document.addEventListener('pointerdown', (e) => {
  if (!e.target.matches('.chgrip') || e.button !== 0) return;
  e.preventDefault();
  const y0 = e.clientY, h0 = UI.chatH;
  document.body.style.cursor = 'ns-resize'; document.body.classList.add('dragging'); e.target.classList.add('drag');
  const move = (m) => setChatH(h0 + m.clientY - y0);
  const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); document.body.style.cursor = ''; document.body.classList.remove('dragging'); const g = $('#chats .chgrip'); if (g) g.classList.remove('drag'); setChatH(UI.chatH, true); };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up, { once: true }); document.addEventListener('pointercancel', up, { once: true });
});
// A press on a resizable box that holds an iframe can only be its CSS resize grip (the iframe covers the rest). Ending that resize over
// the iframe would hand it the mouseup and leave the resize running into the next drag, so iframes ignore the pointer until it ends.
document.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 || !e.target.querySelector?.(':scope > iframe') || getComputedStyle(e.target).resize === 'none') return;
  document.body.classList.add('dragging');
  const up = () => { document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); document.body.classList.remove('dragging'); };
  document.addEventListener('pointerup', up, { once: true }); document.addEventListener('pointercancel', up, { once: true });
});
document.addEventListener('pointerdown', (e) => {
  if (!e.target.matches('.csplit') || e.button !== 0) return;
  e.preventDefault();
  const g = e.target, r = +g.dataset.r, i = +g.dataset.i, j = +g.dataset.j, x0 = e.clientX, px = colPx(r);
  document.body.style.cursor = 'ew-resize'; document.body.classList.add('dragging'); g.classList.add('drag');
  const move = (m) => moveSplit(r, i, m.clientX - x0, px, j);
  const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); document.body.style.cursor = ''; document.body.classList.remove('dragging'); g.classList.remove('drag'); colWidths(r, UI.lw[wKey(r)], true); };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up, { once: true }); document.addEventListener('pointercancel', up, { once: true });
});
document.addEventListener('pointerdown', (e) => {
  const hd = e.target.closest('#vf > header');
  if (!hd || e.target.closest('button, select') || e.button !== 0) return;
  e.preventDefault();
  const p = $('#vf'), x0 = e.clientX - p.offsetLeft, y0 = e.clientY - p.offsetTop;
  p.classList.add('drag'); document.body.classList.add('dragging');
  const move = (m) => { p.style.left = `${Math.max(8, Math.min(m.clientX - x0, innerWidth - p.offsetWidth - 8))}px`; p.style.top = `${Math.max(8, Math.min(m.clientY - y0, innerHeight - p.offsetHeight - 8))}px`; };
  const up = () => { document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); p.classList.remove('drag'); document.body.classList.remove('dragging'); VF.x = p.offsetLeft; VF.y = p.offsetTop; store.set('floss.vf', VF); };
  document.addEventListener('pointermove', move);
  document.addEventListener('pointerup', up, { once: true }); document.addEventListener('pointercancel', up, { once: true });
});
