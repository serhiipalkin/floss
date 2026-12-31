import { A, byAge, owned } from './agents.js';
import { flash, openChat } from './blocks/chats.js';
import { tplsFor } from './blocks/composer.js';
import { openVisual } from './blocks/floating.js';
import { fxCreate, fxOpenPath } from './blocks/files.js';
import { archUp } from './blocks/repos.js';
import { taskDlgHTML, taskFromDlg, taskRunDlgHTML, taskSave, taskStart } from './blocks/tasks.js';
import { navFocus } from './dlgnav.js';
import { arrangeHTML, placeHTML } from './layout.js';
import { modelHTML, modelOk, openModel } from './model.js';
import { rcHTML, openRc } from './remote.js';
import { notifyHTML } from './notifications.js';
import { settingsHTML } from './settings.js';
import { render, toEnd } from './render.js';
import { on } from './router.js';
import { S, UI, curWf, inWf, projOf } from './state.js';
import { $, I, esc, raw } from './util.js';
import { byProjOrder, byWfOrder, running } from './tabs.js';
import { archSelHTML, switchWf } from './workflows.js';

/* ---------- dialogs ---------- */
// Top bar color for a workflow: 24 hues 15° apart, shown in this theme's shade. Hues other workflows use are dimmed but still pickable.
export function huesHTML(w) {
  const used = new Map(S.workflows.filter((x) => x !== w && Number.isFinite(x.hue)).map((x) => [x.hue, x.name]));
  const cur = w && Number.isFinite(w.hue) ? w.hue : null;
  return `<fieldset class="hues"><legend>Color${w ? '' : ' (leave unpicked to get the one least like the others)'}</legend>${[...Array(24)].map((_, i) => { const h = i * 15, u = used.get(h);
    return `<label class="hue${u ? ' used' : ''}" style="--wf-h:${h}" title="${u ? `Used by ${esc(u)}` : `Hue ${h}`}"><input type="radio" name="wfhue" value="${h}"${h === cur ? ' checked' : ''} aria-label="${u ? `Hue ${h}, used by ${esc(u)}` : `Hue ${h}`}"></label>`; }).join('')}</fieldset>`;
}
// Visual templates: global ones (every workflow, every repo) and the current workflow's own.
export const myTpls = () => S.templates.filter((t) => !t.wf || t.wf === UI.wf);
export const inp = 'background:var(--surface);border:1px solid var(--line-2);border-radius:6px;padding:4px 8px;font-size:12px';
// Save a visual as a template (d.src), or rename or move one (d.id); d.back is the dialog to return to.
export function tplDlgHTML(d) {
  const t = d.id && S.templates.find((x) => x.id === d.id), v = !t && S.visuals.find((x) => x.id === d.src), w = curWf(), wf = t ? t.wf : UI.wf;
  if (!t && !v) return `<h2>Gone</h2><p>That ${d.id ? 'template' : 'visual'} no longer exists.</p><div class="acts"><button data-act="dlgback">Close</button></div>`;
  const opt = (val, label, hint) => `<label style="flex-direction:row;align-items:flex-start;gap:6px;color:var(--fg)"><input type="radio" name="tplscope" value="${esc(val)}"${(wf || '') === val ? ' checked' : ''}><span>${label}<br><span class="faint">${hint}</span></span></label>`;
  return `<h2>${t ? 'Edit template' : 'Save as template'}</h2><p>${t ? 'Rename it, say what it is for, or change which workflows can use it.' : `Keeps a copy of <b>${esc(v.title)}</b>. Pick it with "Use template" in a chat, and the agent builds its visual companion pages from it.`}</p>
    <label>Name<input data-f="name" value="${esc(t ? t.name : v.title)}" maxlength="60" style="${inp}"></label>
    <label>What it's for (optional)<textarea data-f="desc" rows="2" maxlength="300" placeholder="For example: comparing 2 to 4 options side by side" style="${inp};font-family:inherit;resize:vertical">${esc(t ? t.desc : '')}</textarea><span class="faint">Shown here when you pick one, and sent to the agent with the template.</span></label>
    <fieldset style="border:0;margin:0;padding:0;display:flex;flex-direction:column;gap:6px"><legend class="muted" style="font-size:12px;padding:0;margin-bottom:4px">Use it in</legend>
      ${opt(UI.wf, `Only ${esc(w ? w.name : 'this workflow')}`, 'This workflow')}
      ${opt('', 'All workflows', 'Every workflow, in every repo')}</fieldset>
    ${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="dlgback">Cancel</button><button class="pri" data-act="dlgok">${t ? 'Save' : 'Save template'}</button></div>`;
}
// The template list: rename, move, delete, preview; opened from a composer (d.for), each row can also be added to the message.
export function tplsDlgHTML(d) {
  const ts = myTpls(), w = curWf();
  const row = (t) => d.del === t.id
    ? `<li><span class="ell" style="flex:1">Delete <b>${esc(t.name)}</b>?</span><button data-act="tpldelno">Keep it</button><button class="danger" data-act="tpldelok" data-id="${t.id}">Delete</button></li>`
    : `<li><button class="tthumb" data-act="tplview" data-id="${t.id}" title="Preview it" aria-label="Preview ${esc(t.name)}"><iframe src="/templates/${t.id}" tabindex="-1" loading="lazy" scrolling="no" title="${esc(t.name)}"></iframe></button>
      <div class="tb"><b class="ell" title="${esc(t.name)}">${esc(t.name)}</b>${t.desc ? `<span class="td">${esc(t.desc)}</span>` : '<span class="td faint">No description</span>'}
      <div class="row" style="gap:6px;flex-wrap:wrap"><button data-act="tpledit" data-id="${t.id}">Edit</button><button data-act="tpldel" data-id="${t.id}">Delete</button>${d.for ? `<button class="pri" data-act="tpluse" data-id="${t.id}"${tplsFor(d.for).includes(t.id) ? ' disabled' : ''}>Use</button>` : ''}</div></div></li>`;
  const grp = (h, l) => l.length ? `<div class="flds"><span class="muted" style="font-size:12px">${h}</span><ul class="tlist">${l.map(row).join('')}</ul></div>` : '';
  return `<h2>Visual templates</h2><p>${d.for ? 'Pick one to send with your message. The agent gets its HTML and builds its visual companion pages from it, keeping its look and layout.' : 'Save one from a visual with the template button on its row in the Visual block.'}</p>
    ${ts.length ? grp(`Only ${esc(w ? w.name : 'this workflow')}`, ts.filter((t) => t.wf)) + grp('All workflows', ts.filter((t) => !t.wf)) : '<p class="faint">No templates yet. Save a visual you like as a template from its row in the Visual block.</p>'}
    ${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="dlgx">Close</button></div>`;
}
export function dlgHTML(d) {
  if (d.kind === 'arrange') return arrangeHTML(d.what);
  if (d.kind === 'notify') return notifyHTML();
  if (d.kind === 'settings') return settingsHTML();
  if (d.kind === 'place') return placeHTML(d);
  if (d.kind === 'fxnew') return `<h2>New ${d.dir ? 'folder' : 'file'}</h2><p>In <span class="mono">${esc(`${d.root}${d.path ? `/${d.path}` : ''}`)}</span></p>\n    <label>Name<input data-f="name" placeholder="${d.dir ? 'src' : 'notes.md'}" style="${inp}"></label>\n    ${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">Make ${d.dir ? 'folder' : 'file'}</button></div>`;
  if (d.kind === 'fxopen') return `<h2>Open a file</h2><p>Paste its path: full, from your home folder (~/…) or from the repo. Add :line to open it at that line.</p>\n    <label>Path<input data-f="path" placeholder="~/projects/app/report.md" style="${inp}"></label>\n    ${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">Open</button></div>`;
  if (d.kind === 'model') return modelHTML(d);
  if (d.kind === 'rc') return rcHTML(d);
  if (d.kind === 'tpl') return tplDlgHTML(d);
  if (d.kind === 'tpls') return tplsDlgHTML(d);
  if (d.kind === 'archsel') return archSelHTML(d);
  if (d.kind === 'task') return taskDlgHTML(d);
  if (d.kind === 'taskrun') return taskRunDlgHTML(d);
  if (d.kind === 'editor') return `<h2>Editor</h2><p>The command Edit runs to open a file. <span class="mono">{file}</span> is the file's full path; without it the path goes at the end. Quotes group words; no shell.</p>
    <label>Command<input data-f="editor" value="${esc(S.editor)}" placeholder="neovide {file}" class="mono" style="background:var(--surface);border:1px solid var(--line-2);border-radius:6px;padding:4px 8px;font-size:12px"></label>
    <p class="faint" style="font-size:11px">For example <span class="mono">neovide {file}</span>, <span class="mono">code -g {file}</span>, <span class="mono">idea {file}</span>, <span class="mono">open -a TextEdit {file}</span>.</p>${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">Save editor</button></div>`;
  const models = (sel) => `<label>Model<select data-f="model">${S.models.map((m) => `<option ${m === sel ? 'selected' : ''}>${m}</option>`).join('')}</select></label>`;
  const err = d.err ? `<div class="err">${esc(d.err)}</div>` : '';
  // Archiving with agents at work: they keep running, so say how many first.
  const archAsk = (n, what, ok, id) => `<h2>Archive ${esc(what.name)}?</h2><p>${n} agent${n === 1 ? '' : 's'} in this ${ok === 'wfarchok' ? 'workflow' : 'project'} ${n === 1 ? 'is' : 'are'} still running. ${n === 1 ? 'It keeps' : 'They keep'} running after you archive it.</p>
    ${err}<div class="acts"><button data-act="archno">Keep it</button><button class="pri" data-act="${ok}"${id ? ` data-id="${id}"` : ''}>Archive ${ok === 'wfarchok' ? 'workflow' : 'project'}</button></div>`;
  if (d.kind === 'wfname' && d.confirm === 'arch' && curWf()) return archAsk(running(S.agents, new Set([UI.wf])), curWf(), 'wfarchok');
  if (d.kind === 'wfname' && d.confirm) { const w = curWf(), n = Object.values(S.agents).filter((a) => a.wf === UI.wf && a.pid).length;
    return `<h2>Delete ${esc(w ? w.name : 'this workflow')}?</h2><p>${n ? `Stops its ${n} running agent${n === 1 ? '' : 's'} and moves` : 'Moves'} the workflow's file and its agents' logs to <span class="mono">${esc(S.store)}/trash</span>. Claude Code's own session files stay where they are.</p>
    ${err}<div class="acts"><button data-act="wfdelno">Keep it</button><button class="pri danger" data-act="wfdelok">Delete workflow</button></div>`; }
  if (d.kind === 'proj' || d.kind === 'projedit') { const p = d.kind === 'projedit' && S.projects.find((x) => x.id === d.id), n = p ? S.workflows.filter((w) => w.project === p.id).length : 0, na = p ? S.workflows.filter((w) => w.project === p.id && w.archived).length : 0;
    if (d.kind === 'projedit' && !p) return `<h2>Gone</h2><p>That project no longer exists.</p><div class="acts"><button data-act="dlgx">Close</button></div>`;
    if (p && d.confirm === 'arch') return archAsk(running(S.agents, new Set(S.workflows.filter((w) => w.project === p.id).map((w) => w.id))), p, 'projarchok', p.id);
    if (p && d.confirm) return `<h2>Delete ${esc(p.name)}?</h2><p>Moves the project's file, with its folders and layout, to <span class="mono">${esc(S.store)}/trash</span>.</p>
    ${err}<div class="acts"><button data-act="projdelno">Keep it</button><button class="pri danger" data-act="projdelok" data-id="${p.id}">Delete project</button></div>`;
    return `<h2>${p ? 'Edit project' : 'New project'}</h2><p>A project groups workflows that share folders and a layout.${p ? '' : ' Its first workflow gets the same name.'}</p>
    <label>Name<input data-f="name" value="${p ? esc(p.name) : ''}" placeholder="For example: Billing" maxlength="60" style="${inp}"></label>
    ${foldersHTML(d, 'Folders')}
    <p>New workflows in this project start with these folders${p ? '; workflows already in it keep their own' : ''}.</p>
    ${p ? `<div class="flds"><span class="muted" style="font-size:12px">Workflows</span><div class="row" style="flex-wrap:wrap"><span class="faint" style="flex:1;font-size:12px">${n ? `${n} workflow${n === 1 ? '' : 's'}${na ? `, ${na} archived` : ''}. Move or delete them to delete the project.` : 'None yet.'}</span><button data-act="projwfnew" data-id="${p.id}">New workflow</button></div></div>` : ''}
    ${err}<div class="acts">${p && !n ? '<button class="danger" data-act="projdel">Delete project</button>' : ''}${p ? `<button data-act="${p.archived ? 'projunarch' : 'projarch'}" data-id="${p.id}" style="margin-right:auto">${p.archived ? 'Unarchive' : 'Archive'} project</button>` : ''}<button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">${p ? 'Save' : 'Create project'}</button></div>`; }
  if (d.kind === 'wf' || d.kind === 'wfname') { const w = curWf(); const ed = d.kind === 'wfname' && w, p = ed ? projOf(UI.wf) : S.projects.find((x) => x.id === d.project);
    return `<h2>${ed ? 'Edit workflow' : 'New workflow'}</h2><p>A workflow holds its own agents, chats and phases. Agents only see and message agents in the same workflow.</p>
    <label>Name<input data-f="name" value="${ed ? esc(w.name) : ''}" placeholder="For example: Add OAuth login" style="${inp}"></label>
    ${ed ? `<label>Description<textarea data-f="description" rows="3" maxlength="600" style="${inp}">${esc(w.description || '')}</textarea><span class="faint">Written for you when the workflow is archived, if empty.</span></label>` : ''}
    ${huesHTML(ed ? w : null)}
    ${S.projects.length ? `<label>${ed ? 'Move to project' : 'Project'}<select data-f="project" data-wfproj>${[...S.projects].sort(byProjOrder).map((x) => `<option value="${x.id}"${p === x ? ' selected' : ''}>${esc(x.name)}${x.archived ? ' (archived)' : ''}</option>`).join('')}</select>
      <span class="faint">${ed ? 'Moving it keeps its own folders and layout.' : "It starts with the project's folders and layout."}</span></label>` : ''}
    ${foldersHTML(d, 'Extra folders')}
    <p>Agents work in this repo and can also read these folders, like <span class="mono">/add-dir</span> (passed as <span class="mono">--add-dir</span>). ${ed ? 'Agents already running keep the folders they started with.' : ''}</p>
    ${ed && p ? `<div class="flds"><span class="muted" style="font-size:12px">Project layout</span><span class="faint" style="font-size:12px">The arrangement of blocks new workflows in ${esc(p.name)} start with.</span>
      <div class="row" style="flex-wrap:wrap"><button data-act="projlaysave">Save layout to project</button><button data-act="projlayreset"${p.layout ? '' : ` disabled title="${esc(p.name)} has no layout yet"`}>Reset to project layout</button></div></div>` : ''}
    ${err}<div class="acts">${ed ? `<button class="danger" data-act="wfdel">Delete workflow</button><button data-act="${w.archived ? 'wfunarch' : 'wfarch'}" data-id="${w.id}" style="margin-right:auto">${w.archived ? 'Unarchive' : 'Archive'} workflow</button>` : ''}<button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">${ed ? 'Save' : 'Create workflow'}</button></div>`; }
  // A top agent can also move to another workflow, with its sub-agents; forks and built-in sub-agents go with theirs.
  if (d.kind === 'rename') { const a = A(d.id), mv = a.kind === 'top' && S.workflows.length > 1; return `<h2>${mv ? 'Edit' : 'Rename'} ${esc(a.id)}</h2><p>Changes the name shown on its chat and its box. The agent itself isn't told.</p>
    <label>Name<input data-f="title" value="${esc(a.title)}" maxlength="80" style="background:var(--surface);border:1px solid var(--line-2);border-radius:6px;padding:4px 8px;font-size:12px"></label>
    ${mv ? `<label>Move to workflow<select data-f="wf">${wfOptions(a.wf)}</select><span class="faint">Its sub-agents go with it. It keeps its folders and session; agents in the old workflow can no longer message it.</span></label>` : ''}${err}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">${mv ? 'Save' : 'Rename'}</button></div>`; }
  if (d.kind === 'sub') { const p = A(d.id); return `<h2>New sub-agent of ${esc(p.id)}</h2><p>Forks ${esc(p.id)}'s session into a new process, so it starts with everything ${esc(p.id)} knows. Each of its turn results goes back to ${esc(p.id)} as a message.</p>
    <label>Task<textarea rows="4" data-f="task" placeholder="What should the sub-agent do?"></textarea></label>${models(p.model)}${err}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">Start the sub-agent</button></div>`; }
  const others = Object.values(S.agents).filter((o) => owned(o) && inWf(o) && !archUp(o) && o.id !== d.id).sort(byAge);
  return `<h2>Connect ${esc(d.id)} to another agent</h2><p>${esc(d.id)} gets your message with the other agent's name and reaches it with the send_to tool.</p>
    ${others.length ? `<label>Agent<select data-f="to">${others.map((o) => `<option value="${o.id}">${esc(o.id)}: ${esc(o.title)}</option>`).join('')}</select></label><label>Message<textarea rows="3" data-f="text" placeholder="What should they work out together?"></textarea></label>` : '<p>No other agents to connect to.</p>'}
    ${err}<div class="acts"><button data-act="dlgx">Cancel</button>${others.length ? `<button class="pri" data-act="dlgok">Send to ${esc(d.id)}</button>` : ''}</div>`;
}
// Every workflow, grouped by project in tab order, the current one (sel) selected.
const wfOptions = (sel) => [...S.projects].sort(byProjOrder).map((p) => {
  const ws = S.workflows.filter((w) => w.project === p.id).sort(byWfOrder);
  return ws.length ? `<optgroup label="${esc(p.name)}${p.archived ? ' (archived)' : ''}">${ws.map((w) => `<option value="${w.id}"${w.id === sel ? ' selected' : ''}>${esc(w.name)}${w.archived ? ' (archived)' : ''}</option>`).join('')}</optgroup>` : '';
}).join('');
// The folder editor of the workflow and project dialogs.
const foldersHTML = (d, label) => `<div class="flds"><span class="muted" style="font-size:12px">${label}</span><div id="dirlist">${dirsHTML(d)}</div>
      <div class="row"><button data-act="dirpick">${I('folder')}Choose folders…</button><input data-dirin class="mono" placeholder="or type a path, e.g. ~/projects/shared-lib" style="flex:1;min-width:0;${inp}"><button data-act="diradd">Add</button></div></div>`;
// A dialog's folder list lives in UI.dlg.dirs until Save; only the list re-renders so typed text stays.
export const dirsHTML = (d) => d.dirs.length ? `<ul class="dlist">${d.dirs.map((x, i) => `<li><span class="mono ell" title="${esc(x)}">${esc(x)}</span><button class="ghost" data-act="dirdel" data-i="${i}" aria-label="Remove ${esc(x)}" title="Remove this folder">×</button></li>`).join('')}</ul>` : '<p class="faint" style="margin:4px 0">None yet: agents only see this repo.</p>';
export function addDirs(list) { const d = UI.dlg; for (const x of list) if (x && !d.dirs.includes(x)) d.dirs.push(x); $('#dirlist').innerHTML = dirsHTML(d); }
export async function pickDirs(btn) {
  btn.disabled = true; btn.lastChild.textContent = 'Waiting for the folder dialog…';
  try { const r = await post('/api/pick-folders', {}); addDirs(r.dirs || []); }
  catch (e) { dlgSay(e.message); }
  finally { btn.disabled = false; btn.lastChild.textContent = 'Choose folders…'; }
}
// The dialog's message line above its buttons: an error, or with ok what just happened.
export function dlgSay(text, ok) {
  const el = $('#dlg .err, #dlg .said') || $('#dlg .acts').insertAdjacentElement('beforebegin', document.createElement('div'));
  el.className = ok ? 'said' : 'err'; el.textContent = text;
}
// The page hears of a new project or workflow over SSE, maybe after the answer: add it now so switchWf finds its project's layout.
const have = (list, x) => { if (!list.some((y) => y.id === x.id)) list.push(x); };
export const sameDirs = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
export function openDlg(d) { UI.dlg = d; $('#dlg').innerHTML = `<div class="scrim" data-act="dlgx"><div class="dlg${d.kind === 'arrange' || d.kind === 'notify' || d.kind === 'archsel' ? ' wide' : ''}" role="dialog" aria-modal="true">${dlgHTML(d)}</div></div>`; const t = $('#dlg input, #dlg textarea'); if (t) t.focus(); else navFocus(); }
export function closeDlg() { UI.dlg = null; $('#dlg').innerHTML = ''; }
// Back to the template list the edit dialog came from, refreshed; else closed.
export function tplBack() { const b = UI.dlg && UI.dlg.back; if (b) { delete b.del; delete b.err; openDlg(b); } else closeDlg(); }
export async function post(url, data, method = 'POST') {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}
export async function dlgOk() {
  const d = UI.dlg, f = {};
  if (d.confirm || d.del || d.kind === 'arrange' || d.kind === 'tpls' || d.kind === 'archsel' || d.kind === 'notify' || d.kind === 'settings' || d.kind === 'place') return; // deleting and unarchiving need the button, not Ctrl+Enter; arranging, "Needs you", Settings and placing a block have nothing to submit
  document.querySelectorAll('#dlg [data-f]').forEach((x) => (f[x.dataset.f] = x.value.trim()));
  const hue = $('#dlg input[name=wfhue]:checked'); if (hue) f.hue = +hue.value;
  const scope = $('#dlg input[name=tplscope]:checked'); if (scope) f.wf = scope.value || null;
  if (d.dirs) { const typed = $('#dlg [data-dirin]'); if (typed && typed.value.trim()) addDirs([typed.value.trim()]); f.dirs = d.dirs; }
  // Creating sends more than one request: a second submit while they are under way is ignored, and a retry reuses the project made.
  const once = ['proj', 'projedit', 'wf'].includes(d.kind);
  if (once && d.busy) return;
  if (once) d.busy = true;
  try {
    if (d.kind === 'model') await modelOk(d);
    else if (d.kind === 'fxnew') { if (!f.name) throw new Error('Write a name first.'); await fxCreate(d, f.name); closeDlg(); }
    else if (d.kind === 'fxopen') { await fxOpenPath(f.path); closeDlg(); }
    else if (d.kind === 'task') { await taskSave(d.root, { op: 'put', i: d.i, label: d.label, task: taskFromDlg(d) }); closeDlg(); }
    else if (d.kind === 'taskrun') { await taskStart(d.via, d.root, d.label, f); closeDlg(); }
    else if (d.kind === 'editor') { await post('/api/editor', { editor: f.editor }); closeDlg(); }
    else if (d.kind === 'proj') { if (!f.name) throw new Error('Write a name first.'); const p = d.made ||= await post('/api/projects', f), w = await post('/api/workflows', { name: p.name, project: p.id }); have(S.projects, p); have(S.workflows, w); closeDlg(); switchWf(w.id); }
    else if (d.kind === 'projedit') { if (!f.name) throw new Error('Write a name first.'); await post(`/api/projects/${d.id}`, f); closeDlg(); }
    else if (d.kind === 'wf') { if (!f.name) throw new Error('Write a name first.');
      // Folders left as the project's go unsent: the server copies those that still exist.
      const p = S.projects.find((x) => x.id === f.project); if (p && sameDirs(f.dirs, p.dirs)) delete f.dirs;
      const w = await post('/api/workflows', f); have(S.workflows, w); closeDlg(); switchWf(w.id); }
    else if (d.kind === 'wfname') { if (!f.name) throw new Error('Write a name first.'); if (f.description === d.desc0) delete f.description; await post(`/api/workflows/${UI.wf}`, f); closeDlg(); }
    else if (d.kind === 'tpl') { if (!f.name) throw new Error('Write a name first.'); await post(d.id ? `/api/templates/${d.id}` : '/api/templates', d.id ? f : { ...f, visual: d.src }); tplBack(); }
    else if (d.kind === 'rename') { if (!f.title) throw new Error('Write a name first.'); await post(`/api/agents/${d.id}/rename`, { title: f.title }); if (f.wf && f.wf !== A(d.id).wf) await post(`/api/agents/${d.id}/move`, { wf: f.wf }); closeDlg(); }
    else if (d.kind === 'sub') { if (!f.task) throw new Error('Write a task first.'); const r = await post(`/api/agents/${d.id}/sub`, f); closeDlg(); openChat(r.id); }
    else { if (!f.text) throw new Error('Write a message first.'); await post(`/api/agents/${d.id}/connect`, f); closeDlg(); openChat(d.id); }
  } catch (e) { dlgSay(e.message); }
  finally { d.busy = false; }
}
export function openNew() {
  // Preselect the model last picked in this browser (starting a chat or /model), else that of the agent started most recently.
  const last = Object.values(S.agents).filter((a) => a.kind === 'top').sort(byAge).pop();
  UI.newChat ||= { model: raw.get('floss.model', null) || (last ? last.model : S.defaultModel) };
  render(true);
  requestAnimationFrame(() => { const c = $('[data-col="new"]'); if (!c) return; c.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); flash(c); c.querySelector('textarea').focus(); });
}
export async function startNew() {
  const task = (UI.drafts.new || '').trim(), atts = UI.atts.new || [];
  if (!task) { UI.newChat.err = 'Write a task first.'; return render(true); }
  try { const r = await post('/api/agents', { task, model: UI.newChat.model, wf: UI.wf, images: atts.map(({ type, data }) => ({ type, data })), templates: tplsFor('new') }); raw.set('floss.model', UI.newChat.model); UI.newChat = null; delete UI.drafts.new; delete UI.atts.new; delete UI.tpl.new; openChat(r.id, true); }
  catch (e) { UI.newChat.err = e.message; render(true); }
}
export async function send(id) {
  if ((UI.drafts[id] || '').trim() === '/model') { delete UI.drafts[id]; render(true); return openModel(id); }
  if ((UI.drafts[id] || '').trim() === '/rc' && id !== 'new') { delete UI.drafts[id]; render(true); return openRc(id); }
  const ses = (UI.drafts[id] || '').trim().match(/^\/resume\s+(\S+)$/);
  if (ses) { try { const r = await post('/api/agents/resume', { wf: UI.wf, sessionId: ses[1] }); delete UI.drafts[id]; if (id === 'new') UI.newChat = null; openChat(r.id, true); } catch (e) { alert(e.message); } return; }
  if (id === 'new') return startNew();
  const text = (UI.drafts[id] || '').trim(), atts = UI.atts[id] || [];
  if (!text && !atts.length) return;
  toEnd(id); // what you send, and the reply, show at the bottom even if you had scrolled up
  try { await post(`/api/agents/${id}/send`, { text, images: atts.map(({ type, data }) => ({ type, data })), templates: tplsFor(id) }); delete UI.drafts[id]; delete UI.atts[id]; delete UI.tpl[id]; delete UI.hist[id]; render(true); toEnd(id); }
  catch (e) { alert(e.message); }
}
// Images to send with the next message: pasted, dropped on the composer or picked with "Attach image". Same types and size the API takes.
export const IMG_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
export function attach(id, files) {
  const imgs = [...files].filter((f) => f.type.startsWith('image/'));
  if (!imgs.length) return alert('Only images can be attached: PNG, JPEG, GIF or WebP.');
  const bad = imgs.find((f) => !IMG_TYPES.includes(f.type)), big = imgs.find((f) => f.size > 5 * 1024 * 1024);
  if (bad) return alert(`${bad.name || 'This image'} is ${bad.type}; attach a PNG, JPEG, GIF or WebP image.`);
  if (big) return alert(`${big.name || 'This image'} is over 5 MB; attach a smaller one.`);
  for (const f of imgs) {
    const r = new FileReader();
    r.onload = () => { (UI.atts[id] ||= []).push({ type: f.type, url: r.result, data: r.result.slice(r.result.indexOf(',') + 1) }); render(true); };
    r.readAsDataURL(f);
  }
}
export function pickImages(id) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = IMG_TYPES.join(','); i.multiple = true;
  i.onchange = () => attach(id, i.files);
  i.click();
}

on('dlgx', (b, id, e) => { return closeDlg(); });
on('dlgok', (b, id, e) => { return dlgOk(); });
on('tpls', (b, id, e) => { return openDlg({ kind: 'tpls', for: id }); });
on('tplsave', (b, id, e) => { return openDlg({ kind: 'tpl', src: id }); });
on('tplview', (b, id, e) => { return openVisual(id); });
on('tpledit', (b, id, e) => { return openDlg({ kind: 'tpl', id, back: UI.dlg }); });
on('tpldel', (b, id, e) => { UI.dlg.del = id; return openDlg(UI.dlg); });
on('tpldelno', (b, id, e) => { delete UI.dlg.del; return openDlg(UI.dlg); });
on('tpldelok', (b, id, e) => { return post(`/api/templates/${id}`, {}, 'DELETE').then(() => { delete UI.dlg.del; openDlg(UI.dlg); }, (er) => { UI.dlg.err = er.message; openDlg(UI.dlg); }); });
on('dlgback', (b, id, e) => { return tplBack(); });
on('veditor', (b, id, e) => { return openDlg({ kind: 'editor' }); });
