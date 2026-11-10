import { post } from './dialogs.js';
import { LAYOUT_KEY, fromProjLayout, toProjLayout } from './layoutmap.js';
import { viewLoad } from './layout.js';
import { render } from './render.js';
import { S, UI } from './state.js';
import { wfLook } from './workflows.js';

/* ---------- project layout: a project keeps one layout; a workflow without its own starts from it ---------- */
const projectOf = (wf) => { const w = S.workflows.find((x) => x.id === wf); return w && (S.projects || []).find((p) => p.id === w.project); };
const wfKeys = (wf) => { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.endsWith(`@${wf}`) && LAYOUT_KEY.test(k)) out.push(k); } return out; };
// The workflow's layout as a project layout; null while it has none of its own (view 0 lay is the marker).
export function captureLayout(wf) {
  if (localStorage.getItem(`floss.lay@${wf}`) == null) return null;
  const entries = {};
  for (const k of wfKeys(wf)) try { entries[k] = JSON.parse(localStorage.getItem(k)); } catch {}
  return toProjLayout(entries, wf);
}
// Write the layout as the workflow's own keys; if storage refuses (quota), undo what was written and say so.
export function applyLayout(wf, layout) {
  const done = [];
  try {
    for (const [k, v] of Object.entries(fromProjLayout(layout, wf))) { localStorage.setItem(k, JSON.stringify(v)); done.push(k); }
    return true;
  } catch {
    for (const k of done) localStorage.removeItem(k);
    return false;
  }
}
export function applyIfNew(wf) {
  const p = projectOf(wf);
  return !!(p && p.layout && localStorage.getItem(`floss.lay@${wf}`) == null && applyLayout(wf, p.layout));
}
// Migration: a project with no layout gets the one of its first workflow that has one; the server keeps the first writer's.
export function uploadMissing() {
  for (const p of S.projects || []) {
    if (p.layout != null) continue;
    for (const w of S.workflows.filter((x) => x.project === p.id)) {
      const layout = captureLayout(w.id);
      if (layout) { post(`/api/projects/${p.id}`, { layout, ifEmpty: true }).catch(() => {}); break; }
    }
  }
}
export async function saveToProject() {
  const p = projectOf(UI.wf), layout = captureLayout(UI.wf);
  if (p && layout) await post(`/api/projects/${p.id}`, { layout });
}
export function resetToProject() {
  const p = projectOf(UI.wf);
  if (!p || !p.layout) return;
  for (const k of wfKeys(UI.wf)) localStorage.removeItem(k);
  applyLayout(UI.wf, p.layout);
  viewLoad(UI.view); wfLook(); render(true);
}
