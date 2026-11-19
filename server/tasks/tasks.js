// The Tasks block: each workflow folder's .vscode/tasks.json, in VS Code's format (JSON with comments and trailing commas), so the same
// file works in VS Code. Shell, process and npm tasks run here, in that folder; dependsOn runs first (dependsOrder "sequence" one at a
// time, else together); a background dependency is started, not waited for. ${workspaceFolder}, ${workspaceFolderBasename},
// ${userHome}, ${pathSeparator} and ${env:NAME} are filled in; ${input:ID} is asked for first when the file's "inputs" has it as a
// promptString or pickString; a task using any other variable (${file}, ${command:…}) can't run here.
// The platform's block (osx, linux, windows) overrides the task's fields. One run per task is kept, its output capped at TASK_OUT.
import fs from 'node:fs';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import { emit } from '../http/sse.js';
import { wfFolders, workflows } from '../store/state.js';
import { argOf, ghosttyArgv, jsonc, shq, taskLabel, taskVars, tasksSpan } from './tasksjson.js';

export const TASK_OUT = 200000, PLAT = { darwin: 'osx', win32: 'windows' }[process.platform] || 'linux';
const VSCODE_VAR = /\$\{(?:(?:command|config|env):[^}]*|workspaceFolder:[^}]*|(?:file|fileBasename|fileBasenameNoExtension|fileExtname|fileDirname|fileDirnameBasename|fileWorkspaceFolder|relativeFile|relativeFileDirname|cwd|lineNumber|selectedText|execPath|defaultBuildTask|pathSeparator|workspaceFolderBasename|workspaceFolder|workspaceRoot|userHome))\}/;
const INPUT = /\$\{input:([^}]+)\}/g;
// The file's "inputs" a task needs, as the page asks for them: id, description, default, options (pickString), password.
const inputDef = (d) => ({ id: d.id, description: d.description || '', default: d.default == null ? '' : String(d.default), options: d.type === 'pickString' ? (d.options || []).map((o) => (o && typeof o === 'object' ? { label: String(o.label ?? o.value), value: String(o.value) } : { label: String(o), value: String(o) })) : null, password: !!d.password });
export const runs = {}; // `${root}\n${label}` -> { id, root, label, status: running | done | failed | stopped, code, t0, t1, out }, child kept off the wire
export const runPub = ({ child, ...r }) => r;
// One folder's tasks, as the page shows them: what runs (cmd), where (cwd), or why it can't run here (why).
export function readTasks(root) {
  const f = path.join(root, '.vscode', 'tasks.json');
  if (!fs.existsSync(f)) return null;
  let j;
  try { j = jsonc(fs.readFileSync(f, 'utf8')); } catch (e) { return { root, err: `.vscode/tasks.json: ${e.message}`, tasks: [] }; }
  const g = { ...j, ...(j[PLAT] || {}) };
  const owns = {}; // label -> its own input definitions
  const tasks = (Array.isArray(j.tasks) ? j.tasks : []).map((t0, i) => {
    const t = { ...t0, ...(t0[PLAT] || {}), options: { ...g.options, ...t0.options, ...(t0[PLAT] || {}).options } };
    const type = t.type || (t.command ? 'process' : ''), label = taskLabel(t);
    const group = typeof t.group === 'object' && t.group ? t.group.kind : t.group, deps = [].concat(t.dependsOn || []).map(String);
    let cmd = '', why = '';
    if (type === 'npm') cmd = `npm run ${shq(String(t.script || ''))}`;
    else if (type === 'shell') cmd = [argOf(t.command), ...(t.args || []).map((a) => shq(String(argOf(a))))].filter((x) => x != null).join(' ');
    else if (type === 'process') cmd = [argOf(t.command), ...(t.args || []).map(argOf)].map((a) => shq(String(a))).join(' ');
    else if (type) why = `"${type}" tasks come from a VS Code extension; only shell, process and npm tasks run here`;
    if (!type && !deps.length) why = 'No command';
    const cwd = taskVars(type === 'npm' && t.path ? path.join(root, t.path) : t.options.cwd || root, root);
    cmd = taskVars(cmd, root);
    const ids = [...new Set([...`${cmd} ${cwd}`.matchAll(INPUT)].map((m) => m[1]))], defs = [];
    for (const id of ids) {
      const d = (Array.isArray(j.inputs) ? j.inputs : []).find((x) => x && x.id === id);
      if (d && (d.type === 'promptString' || d.type === 'pickString')) defs.push(inputDef(d));
      else if (!why) why = d ? `Uses ${'${input:' + id}}, a "${d.type}" input; only promptString and pickString inputs work here` : `Uses ${'${input:' + id}}, which tasks.json doesn't define in "inputs"`;
    }
    const unknown = `${cmd} ${cwd}`.replace(INPUT, '').match(VSCODE_VAR); // shell expansions like ${X:-default} are left to the shell
    if (unknown) why = `Uses ${unknown[0]}, which only VS Code can fill in`;
    owns[label] = defs;
    return { i, raw: t0, plat: !!t0[PLAT], label, type, cmd, cwd, env: t.options.env, deps, seq: t.dependsOrder === 'sequence', bg: !!t.isBackground, group: group || '', def: !!(t.group && t.group.isDefault), detail: t.detail || '', hide: !!t.hide, why };
  }).filter((t) => t.label && !t.hide);
  // need: the inputs to ask for before running it, its dependencies' too.
  const by = Object.fromEntries(tasks.map((t) => [t.label, t]));
  const needOf = (t, seen) => (seen.has(t.label) ? [] : (seen.add(t.label), [...owns[t.label], ...t.deps.flatMap((d) => (by[d] ? needOf(by[d], seen) : []))]));
  for (const t of tasks) t.need = needOf(t, new Set()).filter((d, k, a) => a.findIndex((x) => x.id === d.id) === k);
  return { root, tasks };
}
// Saves an edit from the Tasks block: put (b.i null: a new task at the end), del or move (to b.to) one task, found by its index and
// checked by its label, so an edit made elsewhere in the meantime isn't overwritten. Only the "tasks" array's text is rewritten:
// comments elsewhere in the file stay, comments inside the array go. A folder without the file gets one.
export function saveTasks(wf, root, b) {
  if (!wfRoots(wf).includes(root)) throw Object.assign(new Error('Not a folder of this workflow'), { code: 404 });
  const f = path.join(root, '.vscode', 'tasks.json');
  let s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '{\n  "version": "2.0.0",\n  "tasks": []\n}\n';
  const j = jsonc(s), ts = Array.isArray(j.tasks) ? j.tasks : [];
  const at = (i) => { if (!ts[i] || taskLabel(ts[i]) !== b.label) throw new Error('tasks.json changed since it was read; press ↻ and try again'); };
  if (b.op === 'put') {
    const label = taskLabel(b.task || {});
    if (!label) throw new Error('Write a name first.');
    if (ts.some((t, i) => i !== b.i && taskLabel(t) === label)) throw new Error(`There is already a task named "${label}"`);
    if (b.i == null) ts.push(b.task); else { at(b.i); ts[b.i] = b.task; }
    // A renamed task: the tasks that depend on it follow.
    if (b.i != null && label !== b.label) for (const t of ts) if (t.dependsOn) t.dependsOn = Array.isArray(t.dependsOn) ? t.dependsOn.map((d) => (d === b.label ? label : d)) : t.dependsOn === b.label ? label : t.dependsOn;
  } else if (b.op === 'del') { at(b.i); ts.splice(b.i, 1); }
  else if (b.op === 'move') { at(b.i); ts.splice(Math.max(0, Math.min(+b.to, ts.length - 1)), 0, ts.splice(b.i, 1)[0]); }
  else throw new Error('Unknown change');
  const sp = tasksSpan(s);
  if (sp) { const ind = s.slice(s.lastIndexOf('\n', sp[0]) + 1, sp[0]).match(/^\s*/)[0]; s = s.slice(0, sp[0]) + JSON.stringify(ts, null, 2).replace(/\n/g, `\n${ind}`) + s.slice(sp[1]); }
  else s = `${JSON.stringify({ ...j, tasks: ts }, null, 2)}\n`;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, s);
}
export function wfRoots(wf) {
  const w = workflows[wf];
  if (!w) throw Object.assign(new Error('No such workflow'), { code: 404 });
  return wfFolders(w);
}
export const listTasks = (wf) => wfRoots(wf).map(readTasks).filter(Boolean);
// Runs a task by label (its dependencies first); resolves with whether it succeeded. A running task isn't started twice.
export function findTask(wf, root, label) {
  if (!wfRoots(wf).includes(root)) throw Object.assign(new Error('Not a folder of this workflow'), { code: 404 });
  const t = ((readTasks(root) || {}).tasks || []).find((x) => x.label === label);
  if (!t) throw Object.assign(new Error(`No task "${label}" in ${path.basename(root)}`), { code: 404 });
  if (t.why) throw new Error(t.why);
  return t;
}
// The task with the values the person gave (or the inputs' defaults) put in.
export function withInputs(t, vals = {}) {
  const v = Object.fromEntries(t.need.map((d) => [d.id, vals[d.id] ?? d.default]));
  const fill = (x) => String(x).replace(INPUT, (m, id) => v[id] ?? m);
  return { ...t, cmd: fill(t.cmd), cwd: fill(t.cwd), env: t.env && Object.fromEntries(Object.entries(t.env).map(([k, x]) => [k, fill(x)])) };
}
export async function runTask(wf, root, label, seen = new Set(), vals = {}) {
  const t = withInputs(findTask(wf, root, label), vals);
  if (seen.has(label)) throw new Error(`"${label}" depends on itself`);
  seen.add(label);
  const id = `${root}\n${label}`;
  if (runs[id] && runs[id].status === 'running') return true;
  const r = runs[id] = { id, root, label, status: 'running', code: null, t0: Date.now(), t1: null, out: '' };
  const out = (s) => { r.out = (r.out + s).slice(-TASK_OUT); emit({ t: 'runout', id, s }); };
  emit({ t: 'run', run: runPub(r) });
  // Stop marks it stopped at once; its end only adds the exit code and time then.
  const end = (status, code) => { if (r.t1) return; Object.assign(r, { status: r.status === 'stopped' ? 'stopped' : status, code, t1: Date.now(), child: null }); emit({ t: 'run', run: runPub(r) }); };
  try {
    const go = (d) => runTask(wf, root, d, new Set(seen), vals);
    const ok = t.seq ? await t.deps.reduce((p, d) => p.then((k) => k && go(d)), Promise.resolve(true)) : (await Promise.all(t.deps.map(go))).every(Boolean);
    if (!ok) { out('A task it depends on failed.\n'); end('failed', null); return false; }
  } catch (e) { out(`${e.message}\n`); end('failed', null); return false; }
  if (r.status !== 'running') { end('stopped', null); return false; } // stopped while its dependencies ran
  if (!t.cmd) { end('done', 0); return true; }
  out(`> ${t.cmd}\n`);
  return new Promise((ok) => {
    // Its own process group, so Stop ends what the shell started too.
    const child = r.child = spawn(t.cmd, { cwd: t.cwd, env: { ...process.env, ...t.env }, shell: process.env.SHELL || true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (b) => out(b.toString()));
    child.stderr.on('data', (b) => out(b.toString()));
    child.on('error', (e) => { out(`${e.message}\n`); end('failed', null); ok(false); });
    child.on('close', (code, sig) => { end(sig ? 'stopped' : code ? 'failed' : 'done', code); ok(code === 0); });
    if (t.bg) ok(true); // a watcher or server: what depends on it starts now
  });
}
// Opens a task in a Ghostty window instead of running it here: Floss gives a task no terminal, so a TUI or a prompt can't work in it.
// Only the task's own command: one that runs other tasks first is run with Run. Floss doesn't follow or stop it.
export function openInGhostty(wf, root, label, vals) {
  const t = withInputs(findTask(wf, root, label), vals);
  if (process.platform !== 'darwin') throw new Error('Opening in Ghostty works on macOS only');
  if (t.deps.length || !t.cmd) throw new Error(`"${label}" runs other tasks first; use Run`);
  return new Promise((ok, no) => execFile('osascript', ghosttyArgv(t, process.env.SHELL || '/bin/sh'), (e, so, se) => (e ? no(new Error(String(se).trim() || e.message)) : ok())));
}
export function stopTask(id) {
  const r = runs[id];
  if (!r || r.status !== 'running') return;
  r.status = 'stopped'; emit({ t: 'run', run: runPub(r) });
  if (r.child) try { process.kill(-r.child.pid, 'SIGTERM'); } catch { r.child.kill('SIGTERM'); }
}
export const stopTasks = () => Object.keys(runs).forEach(stopTask);
