import { post } from './dialogs.js';
import { LAYOUT_KEY, fromProjLayout, toProjLayout } from './layoutmap.js';
import { viewLoad } from './layout.js';
import { render } from './render.js';
import { S, UI, projOf } from './state.js';
import { wfLook } from './workflows.js';

/* ---------- project layout: a project keeps one layout; a workflow without its own starts from it ---------- */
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
  const p = projOf(wf);
  return !!(p && p.layout && localStorage.getItem(`floss.lay@${wf}`) == null && applyLayout(wf, p.layout));
}
// Migration: a project the migration made (upload) with no layout gets the one of its first workflow that has one; the server keeps
// the first writer's. Projects made later never get one this way.
export function uploadMissing() {
  for (const p of S.projects) {
    if (!p.upload || p.layout != null) continue;
    for (const w of S.workflows.filter((x) => x.project === p.id)) {
      const layout = captureLayout(w.id);
      if (layout) { post(`/api/projects/${p.id}`, { layout, ifEmpty: true }).catch(() => {}); break; }
    }
  }
}
// Overwrites the project's layout with this workflow's; resolves to the project, or throws saying why nothing was saved.
export async function saveToProject() {
  const p = projOf(UI.wf), layout = captureLayout(UI.wf);
  if (!p) throw new Error('This workflow has no project.');
  if (!layout) throw new Error('This workflow has no layout of its own yet: arrange its blocks first.');
  await post(`/api/projects/${p.id}`, { layout });
  return p;
}
// This workflow's layout becomes its project's. False when there is none or storage refuses it; then the old layout is put back.
export function resetToProject() {
  const p = projOf(UI.wf);
  if (!p || !p.layout) return false;
  const old = wfKeys(UI.wf).map((k) => [k, localStorage.getItem(k)]);
  for (const [k] of old) localStorage.removeItem(k);
  if (!applyLayout(UI.wf, p.layout)) {
    for (const [k, v] of old) try { localStorage.setItem(k, v); } catch {}
    return false;
  }
  viewLoad(UI.view); wfLook(); render(true);
  return true;
}
