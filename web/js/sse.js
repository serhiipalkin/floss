import { chatSections } from './blocks/chats.js';
import { fileSections } from './blocks/fileblock.js';
import { filesSeen } from './blocks/floating.js';
import { graphLoad } from './blocks/graph.js';
import { openDlg } from './dialogs.js';
import { layoutPaint, viewLoad } from './layout.js';
import { notifyAsks, notifyReset, notifySeen } from './notifications.js';
import { phasesPaint } from './phases.js';
import { applyIfNew, uploadMissing } from './projlayout.js';
import { collPaint } from './side.js';
import { S, UI, setS } from './state.js';
import { store } from './util.js';
import { archSelRedraw, firstWf, leaveArchived, wfLook } from './workflows.js';

/* ---------- server state over SSE ---------- */
export function apply(p) {
  let prevWfs = S.workflows, prevProjs = S.projects; // to see what a patch archived
  const was = { docs: S.docs, visuals: S.visuals }; // before the lists are replaced: what is new is found against these
  if (p.t === 'snapshot') { setS({ agents: {}, links: p.links, workflows: p.workflows, projects: p.projects || [], visuals: p.visuals || [], docs: p.docs || [], templates: p.templates || [], notes: p.notes || [], limits: p.limits || {}, repos: p.repos || [], changes: p.changes || [], runs: Object.fromEntries((p.runs || []).map((r) => [r.id, r])), repo: p.repo || '', editor: p.editor || '', commands: p.commands || [], models: p.models, modelList: p.modelList || [], defaultModel: p.defaultModel, store: p.store }); document.title = `Floss · PID ${p.pid}`; for (const a of p.agents) S.agents[a.id] = a; }
  else if (p.t === 'agent') { const old = S.agents[p.a.id]; S.agents[p.a.id] = { ...p.a, items: (old || {}).items || [] }; if (old && old.wf !== p.a.wf) chatSections(); } // moved to another workflow: its chat block leaves this one
  else if (p.t === 'item') { const a = S.agents[p.id]; if (a) a.items[p.i] = p.item; }
  else if (p.t === 'items') { const a = S.agents[p.id]; if (a) a.items = p.items; }
  else if (p.t === 'links') S.links = p.links;
  else if (p.t === 'workflows') { prevWfs = S.workflows; S.workflows = p.workflows; }
  else if (p.t === 'projects') { prevProjs = S.projects; S.projects = p.projects; }
  else if (p.t === 'visuals') { const prev = S.visuals; S.visuals = p.visuals; filesSeen(prev, S.visuals, 'visuals'); }
  else if (p.t === 'commands') S.commands = p.commands;
  else if (p.t === 'models') S.modelList = p.models;
  else if (p.t === 'docs') { const prev = S.docs; S.docs = p.docs; filesSeen(prev, S.docs, 'docs'); }
  else if (p.t === 'templates') S.templates = p.templates;
  else if (p.t === 'notes') { const prev = S.notes; S.notes = p.notes; filesSeen(prev, S.notes, 'notes'); }
  else if (p.t === 'repos') S.repos = p.repos;
  else if (p.t === 'limits') S.limits = p.limits;
  else if (p.t === 'changes') S.changes = p.changes;
  else if (p.t === 'editor') S.editor = p.editor;
  else if (p.t === 'run') S.runs[p.run.id] = p.run;
  else if (p.t === 'runout') { const r = S.runs[p.id]; if (r) r.out = (r.out + p.s).slice(-200000); }
  // Fall back to the first workflow when the remembered one is gone (deleted, or another store). A workflow with no layout of its own
  // starts from its project's, written before any viewLoad (phasesPaint's too) lets fileSections keep the shared fallback as its own; here
  // on any patch, since the "First workflow" made when the last one is deleted arrives in a workflows patch before the snapshot.
  if (S.workflows.length && !S.workflows.some((w) => w.id === UI.wf)) { UI.wf = firstWf(); store.set('floss.wf', UI.wf); if (applyIfNew(UI.wf)) viewLoad(UI.view); wfLook(); }
  if (p.t === 'snapshot' && applyIfNew(UI.wf)) { viewLoad(UI.view); wfLook(); }
  if (p.t === 'workflows' || p.t === 'projects') leaveArchived(prevWfs, prevProjs); // the selected workflow or its project was just archived
  // Projects made from workflows before projects existed take their layout from here; before any viewLoad, so the shared fallback it
  // saves as this workflow's own is never uploaded.
  if (p.t === 'snapshot' || p.t === 'projects') uploadMissing();
  if (p.t === 'snapshot' || p.t === 'repos') graphLoad(); // an agent worked in a repo: it may have committed; after the workflow is known, its repos are
  if ((p.t === 'snapshot' || p.t === 'templates') && UI.dlg && UI.dlg.kind === 'tpls') openDlg(UI.dlg); // the list follows saves, edits and deletes
  if ((p.t === 'snapshot' || p.t === 'workflows') && UI.dlg && UI.dlg.kind === 'archsel') archSelRedraw(); // rows follow summaries, unarchives and deletes
  if (p.t === 'snapshot' || p.t === 'workflows') phasesPaint(); // the phase lives in the workflow
  if (p.t === 'snapshot') { fileSections(); chatSections(); layoutPaint(); collPaint(); }
  // Last, once state and layout are settled: a snapshot only sets the baseline; patches may raise notifications.
  if (p.t === 'snapshot') notifyReset();
  else if (p.t === 'agent' || p.t === 'item' || p.t === 'items') notifyAsks();
  else if (p.t === 'docs' || p.t === 'visuals') notifySeen(was, { docs: S.docs, visuals: S.visuals });
}
