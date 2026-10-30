// Clicks on [data-act] elements: each block registers what its actions do with on(); one delegated listener dispatches them.
const acts = {};
export const on = (act, fn) => { acts[act] = fn; };
export function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  if (b.classList.contains('scrim') && e.target !== b) return; // clicks inside the dialog
  const fn = acts[b.dataset.act];
  if (fn) return fn(b, b.dataset.id, e);
}
