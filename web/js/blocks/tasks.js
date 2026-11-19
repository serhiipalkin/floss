// Tasks: each workflow folder's .vscode/tasks.json, in VS Code's format, so VS Code runs the same tasks. Read again when the workflow
// or its folders change, and by ↻; runs and their output come from the server (runs, {t:'run'}, {t:'runout'}). Open outputs are page-only.
import { ago } from './docs.js';
import { gget } from './graph.js';
import { base, wfDirs } from './repos.js';
import { closeDlg, openDlg, post } from '../dialogs.js';
import { convScroll, render } from '../render.js';
import { on } from '../router.js';
import { S, UI } from '../state.js';
import { I, esc } from '../util.js';

export const TK = { key: null, roots: [], err: '', open: {}, edit: false };
export async function tasksLoad() {
  TK.key = `${UI.wf}\n${wfDirs().join('\n')}`;
  try { TK.roots = (await gget(`/api/tasks?wf=${encodeURIComponent(UI.wf)}`)).roots; TK.err = ''; } catch (e) { TK.roots = []; TK.err = e.message; }
  render();
}
export const ansi = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]|\x1b\][^\x07]*\x07/g, '');
export const TST = { running: ['run', 'Running'], done: ['ok', 'Done'], failed: ['bad', 'Failed'], stopped: ['todo', 'Stopped'] };
export function taskHTML(root, t) {
  const id = `${root}\n${t.label}`, r = S.runs[id], on = r && r.status === 'running', [c, n] = r ? TST[r.status] : [], open = r && TK.open[id];
  const what = t.cmd || (t.deps.length ? `Runs ${t.deps.join(', ')}` : '');
  return `<div class="vrow trow" data-root="${esc(root)}" data-ti="${t.i}"><div class="row">${TK.edit ? `<span class="tgrip" draggable="true" title="Drag to move this task" aria-hidden="true">⠿</span>` : I('terminal')}<b class="ell" style="flex:1" title="${esc(t.label)}">${esc(t.label)}</b>${t.group ? `<span class="mtag ok" title="${t.def ? 'The default ' + esc(t.group) + ' task' : 'In the ' + esc(t.group) + ' group'}">${esc(t.group)}</span>` : ''}${r ? `<span class="st ${c}" title="${r.t1 ? `Ended ${esc(new Date(r.t1).toLocaleString())}` : `Started ${esc(new Date(r.t0).toLocaleString())}`}">${n}${r.status === 'failed' && r.code != null ? ` (exit ${r.code})` : ''}</span>` : ''}${TK.edit || t.why || !t.cmd || t.deps.length ? '' : `<button data-act="tghostty" data-root="${esc(root)}" data-label="${esc(t.label)}" title="Run it in a new Ghostty window, a real terminal, for a TUI or a prompt. Floss doesn't follow or stop it there.">Open in Ghostty</button>`}${TK.edit ? taskEditHTML(root, t) : t.why ? '' : `<button data-act="${on ? 'tstop' : 'trun'}" data-root="${esc(root)}" data-label="${esc(t.label)}" title="${on ? 'Stop this task and what it started' : `Run this task in ${esc(base(root))}${t.deps.length ? ', after what it depends on' : ''}`}">${on ? 'Stop' : r ? 'Run again' : 'Run'}</button>`}</div>
    ${what ? `<div class="mono faint ell" style="font-size:11px" title="${esc(what)}${t.cwd !== root ? `\nin ${esc(t.cwd)}` : ''}">${esc(what)}</div>` : ''}${t.detail ? `<div class="faint" style="font-size:11px">${esc(t.detail)}</div>` : ''}${t.why ? `<div class="faint" style="font-size:11px">${esc(t.why)}</div>` : ''}
    ${r ? `<div class="row faint" style="font-size:11px"><button class="flk" data-act="tout" data-id="${esc(id)}" aria-expanded="${!!open}">${open ? 'Hide output' : 'Show output'}</button><span style="flex:1"></span><span>${ago(r.t1 || r.t0)}</span></div>${open ? `<pre class="mono tout" data-conv="task:${esc(id)}">${esc(ansi(r.out)) || '<span class="faint">No output yet</span>'}</pre>` : ''}` : ''}</div>`;
}
// In edit mode every folder of the workflow shows, so a task can be added to one without a tasks.json yet.
export function tasksHTML() {
  if (TK.err) return `<div class="empty">${esc(TK.err)}</div>`;
  const rs = TK.edit ? wfDirs().map((root) => TK.roots.find((g) => g.root === root) || { root, tasks: [], none: true }) : TK.roots;
  if (!rs.length) return `<div class="empty">Add .vscode/tasks.json to a folder of this workflow, in VS Code's format, and its tasks show here to run. Edit adds tasks from here.</div>`;
  const many = rs.length > 1 || rs[0].root !== S.repo;
  const head = (g) => `<div class="fgrp">${I('folder')}<b class="ell" style="flex:1" title="${esc(g.root)}">${esc(base(g.root))}</b>${TK.edit && !g.none ? `<button class="ghost" data-act="vopen" data-id="${esc(`fx:${g.root}\n.vscode/tasks.json`)}" title="Show this folder's .vscode/tasks.json">Open file</button>` : ''}${TK.edit ? `<button class="ghost" data-act="tadd" data-root="${esc(g.root)}" title="Add a task to ${esc(base(g.root))}'s .vscode/tasks.json${g.none ? ', creating it' : ''}">+ Add task</button>` : ''}</div>`;
  const none = (g) => g.tasks.length || g.err ? '' : `<div class="faint" style="font-size:12px">${g.none ? 'No .vscode/tasks.json yet' : 'No tasks in .vscode/tasks.json'}</div>`;
  return `<div class="slist">${rs.map((g) => `${many || TK.edit ? head(g) : ''}${g.err ? `<div class="empty">${esc(g.err)}</div>` : ''}${none(g)}${g.tasks.map((t) => taskHTML(g.root, t)).join('')}`).join('')}</div>`;
}
export const taskOf = (root, i) => ((TK.roots.find((g) => g.root === root) || {}).tasks || []).find((t) => t.i === +i);
// Edit mode's controls on a task: up and down (to the place of the task above or below it), and its dialog.
export function taskEditHTML(root, t) {
  const ts = TK.roots.find((g) => g.root === root).tasks, k = ts.indexOf(t);
  const mv = (d, n, ic) => `<button class="ghost" data-act="tmove" data-root="${esc(root)}" data-ti="${t.i}" data-to="${ts[k + d] ? ts[k + d].i : ''}" ${ts[k + d] ? '' : 'disabled'} aria-label="${n}" title="${n}">${ic}</button>`;
  return `${mv(-1, 'Move up', '↑')}${mv(1, 'Move down', '↓')}<button data-act="tedit" data-root="${esc(root)}" data-ti="${t.i}" title="Change or delete this task">Edit</button>`;
}
// Saves one change to a folder's tasks.json and shows the list the server read back.
export async function taskSave(root, b) {
  const r = await post('/api/tasks/save', { wf: UI.wf, root, ...b });
  TK.roots = r.roots; render();
}
export const TGRP = [['', 'None'], ['build', 'Build'], ['test', 'Test']];
export const argsOf = (t) => (t.args || []).map((a) => (a && typeof a === 'object' ? a.value : a)).join('\n');
export function taskDlgHTML(d) {
  const t = d.raw, grp = typeof t.group === 'object' && t.group ? t.group.kind : t.group || '', type = t.type || (t.command ? 'process' : 'shell');
  const inp = (f, n, v, ph = '', mono = false) => `<label>${n}<input class="tin${mono ? ' mono' : ''}" data-f="${f}" value="${esc(v ?? '')}" placeholder="${esc(ph)}"></label>`;
  const chk = (f, n, on, tip) => `<label class="chk" title="${esc(tip)}"><input type="checkbox" data-c="${f}" ${on ? 'checked' : ''}>${n}</label>`;
  const err = d.err ? `<div class="err">${esc(d.err)}</div>` : '';
  if (d.del) return `<h2>Delete ${esc(d.label)}?</h2><p>Takes it out of ${esc(base(d.root))}/.vscode/tasks.json.</p>${err}<div class="acts"><button data-act="tdelno">Keep it</button><button class="pri danger" data-act="tdelok">Delete task</button></div>`;
  return `<h2>${d.i == null ? `New task in ${esc(base(d.root))}` : `Edit ${esc(d.label)}`}</h2><p>Saved to ${esc(base(d.root))}/.vscode/tasks.json in VS Code's format; settings not shown here are kept.${d.plat ? ' It has settings for this system (osx, linux or windows) that override these.' : ''}</p>
    ${inp('label', 'Name', t.label, 'For example: Run tests')}
    <label>Type<select data-f="type">${[['shell', 'Shell: the command runs in your shell'], ['process', 'Process: runs the program directly'], ['npm', 'npm: runs a package.json script']].map(([v, n]) => `<option value="${v}" ${v === type ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    ${inp('cmd', "Command, or for npm the script's name", type === 'npm' ? t.script : t.command, 'For example: npm test', true)}
    <label>Arguments, one per line<textarea class="mono" rows="2" data-f="args">${esc(argsOf(t))}</textarea></label>
    ${inp('deps', "Runs first: other tasks' names, comma separated", [].concat(t.dependsOn || []).join(', '))}
    ${chk('seq', 'Run those one at a time, in order', t.dependsOrder === 'sequence', 'Otherwise they run together')}
    ${inp('cwd', 'Run in', (t.options || {}).cwd, '${workspaceFolder}', true)}
    ${inp('detail', 'Description', t.detail)}
    <div class="row" style="gap:12px;align-items:flex-end"><label>Group<select data-f="group">${TGRP.map(([v, n]) => `<option value="${v}" ${v === grp ? 'selected' : ''}>${n}</option>`).join('')}</select></label>${chk('def', 'Default in its group', !!(t.group && t.group.isDefault), 'VS Code runs it for Run Build Task or Run Test Task')}</div>
    ${chk('bg', 'Keeps running (a server or watcher)', !!t.isBackground, 'Tasks that depend on it start without waiting for it to end')}
    ${err}<div class="acts">${d.i == null ? '' : '<button class="danger" data-act="tdel" style="margin-right:auto">Delete task</button>'}<button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">${d.i == null ? 'Add task' : 'Save task'}</button></div>`;
}
// The dialog's fields onto the task as it is in the file: what the dialog doesn't show stays; a field left empty is taken out.
export function taskFromDlg(d) {
  const f = {}, c = {};
  document.querySelectorAll('#dlg [data-f]').forEach((x) => (f[x.dataset.f] = x.value.trim()));
  document.querySelectorAll('#dlg [data-c]').forEach((x) => (c[x.dataset.c] = x.checked));
  const t = JSON.parse(JSON.stringify(d.raw)), set = (k, v) => { if (v === '' || v == null || v === false || (Array.isArray(v) && !v.length)) delete t[k]; else t[k] = v; };
  set('label', f.label); t.type = f.type;
  if (f.type === 'npm') { set('script', f.cmd); delete t.command; delete t.args; }
  else { set('command', f.cmd); delete t.script; if (f.args !== argsOf(d.raw)) set('args', f.args.split('\n').map((a) => a.trim()).filter(Boolean)); }
  const deps = f.deps.split(',').map((x) => x.trim()).filter(Boolean);
  set('dependsOn', deps.length === 1 ? deps[0] : deps); set('dependsOrder', deps.length > 1 && c.seq ? 'sequence' : '');
  t.options = { ...t.options }; if (f.cwd) t.options.cwd = f.cwd; else delete t.options.cwd; if (!Object.keys(t.options).length) delete t.options;
  set('detail', f.detail);
  set('group', f.group && (c.def ? { kind: f.group, isDefault: true } : f.group));
  set('isBackground', c.bg);
  return t;
}

// Run and Open in Ghostty. A task with ${input:…} variables asks for their values first, in a dialog.
export async function taskStart(via, root, label, values) {
  const k = `${root}\n${label}`, body = { wf: UI.wf, root, label, values };
  if (via === 'ghostty') return post('/api/tasks/ghostty', body);
  TK.open[k] = true;
  S.runs[k] = await post('/api/tasks/run', body); convScroll[`task:${k}`] = 'end'; render();
}
const ask = (via, b) => {
  const { root, label } = b.dataset, t = ((TK.roots.find((g) => g.root === root) || {}).tasks || []).find((x) => x.label === label);
  return t && t.need.length ? openDlg({ kind: 'taskrun', via, root, label, need: t.need }) : taskStart(via, root, label, {}).catch((er) => alert(er.message));
};
export function taskRunDlgHTML(d) {
  const field = (n) => `<label>${esc(n.description || n.id)}${n.options ? `<select data-f="${esc(n.id)}">${n.options.map((o) => `<option value="${esc(o.value)}" ${o.value === n.default ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>` : `<input class="tin mono" data-f="${esc(n.id)}" value="${esc(n.default)}" ${n.password ? 'type="password"' : ''}>`}</label>`;
  return `<h2>${esc(d.label)}</h2><p>Values for the variables this task asks for in ${esc(base(d.root))}/.vscode/tasks.json.</p>${d.need.map(field).join('')}${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="dlgx">Cancel</button><button class="pri" data-act="dlgok">${d.via === 'ghostty' ? 'Open in Ghostty' : 'Run'}</button></div>`;
}
on('trun', (b, id, e) => ask('run', b));
on('tghostty', (b, id, e) => ask('ghostty', b));
on('tstop', (b, id, e) => { return post('/api/tasks/stop', { root: b.dataset.root, label: b.dataset.label }).catch((er) => alert(er.message)); });
on('tout', (b, id, e) => { if (TK.open[id]) delete TK.open[id]; else { TK.open[id] = true; convScroll[`task:${id}`] = 'end'; } return render(); });
on('treload', (b, id, e) => { return tasksLoad(); });
on('tedmode', (b, id, e) => { TK.edit = !TK.edit; return render(); });
on('tadd', (b, id, e) => { return openDlg({ kind: 'task', root: b.dataset.root, i: null, raw: { label: '', type: 'shell', command: '', problemMatcher: [] } }); });
on('tedit', (b, id, e) => { { const t = taskOf(b.dataset.root, b.dataset.ti); return t && openDlg({ kind: 'task', root: b.dataset.root, i: t.i, label: t.label, raw: t.raw, plat: t.plat }); } });
on('tmove', (b, id, e) => { { const t = taskOf(b.dataset.root, b.dataset.ti); return t && taskSave(b.dataset.root, { op: 'move', i: t.i, label: t.label, to: +b.dataset.to }).catch((er) => alert(er.message)); } });
on('tdel', (b, id, e) => { UI.dlg.del = true; return openDlg(UI.dlg); });
on('tdelno', (b, id, e) => { delete UI.dlg.del; return openDlg(UI.dlg); });
on('tdelok', (b, id, e) => { { const d = UI.dlg; return taskSave(d.root, { op: 'del', i: d.i, label: d.label }).then(closeDlg, (er) => { delete d.del; d.err = er.message; openDlg(d); }); } });
