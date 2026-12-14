// claude processes: one per agent we own, stream-json in and out, every stdout line logged and fed to the reducer.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { live } from './hooks.js';
import { onLine, pocLine } from './reducer.js';
import { BASE_ARGS, CLAUDE, DEFAULT_MODEL, PORT, RELAY, REPO, logPath, MCP_NAME } from '../config.js';
import { setCommands, setModels } from '../settings.js';
import { touch } from '../store/items.js';
import { save } from '../store/persist.js';
import { agents, procs, waiting, wfFolders, workflows } from '../store/state.js';

export function mcpConfig(name) {
  return JSON.stringify({ mcpServers: { [MCP_NAME]: { type: 'stdio', command: process.execPath, args: [RELAY], env: { FLOSS_AGENT: name, FLOSS_PORT: String(PORT) } } } });
}
// Force the subscription login: never let an API key or token reach a child.
// Headless (-p) Claude Code hides the Artifact tools ("sdk_default_off") unless CLAUDE_CODE_ARTIFACT is set; agents get
// them as a terminal session does. Start Floss with CLAUDE_CODE_ARTIFACT=0 to keep them off.
export function childEnv() {
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;
  env.CLAUDE_CODE_ARTIFACT ??= '1';
  return env;
}
// On start every agent is stopped, so a short-lived process (no message, no model call) answers `initialize` for the list.
export function fetchCommands() {
  const child = spawn(CLAUDE, [...BASE_ARGS, '--model', DEFAULT_MODEL], { cwd: REPO, env: childEnv(), stdio: ['pipe', 'pipe', 'ignore'] });
  const done = setTimeout(() => child.kill(), 60000);
  child.on('error', (e) => console.error('Could not list slash commands:', e.message));
  child.on('close', () => clearTimeout(done));
  child.stdin.on('error', () => {});
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    let ev; try { ev = JSON.parse(line); } catch { return; }
    const r = ev.type === 'control_response' && ev.response && ev.response.response;
    if (!r) return;
    if (r.commands) setCommands(r.commands);
    if (r.models) setModels(r.models);
    child.kill();
  });
  child.stdin.write(JSON.stringify({ type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'initialize' } }) + '\n');
}
// Every agent is told this: Floss shows the pages it makes, so a browser would be a second, unlisted copy of the same page.
const PAGES_PROMPT = 'Pages for the user (the brainstorming visual companion) belong in Floss. Do not open them in a browser: no `open`, and no `--open` for start-server.sh. Write each page with the Write tool into the session\'s content folder (screen_dir in its server-info), so Floss lists it in the Visual block and shows it in its panel. In docs you write (specs, plans, notes), refer to files and pages with relative markdown links, e.g. [color-mode-v2.html](../../../.superpowers/brainstorm/<session>/content/color-mode-v2.html), not with names in backticks, so Floss opens them in its panel.';
// fork: a parent session id to branch from. resume: continue this agent's own session after it stopped.
export function spawnAgent(a, { fork, resume } = {}) {
  const env = childEnv();

  // Folders the workflow has right now; an agent keeps the ones it started with, also when resumed. Its cwd is the first of them;
  // a fork starts in its parent's (Claude Code finds a session by its cwd), and one saved without a cwd started in the Floss repo.
  if (!resume) {
    const fs0 = workflows[a.wf] ? wfFolders(workflows[a.wf]) : [REPO], par = fork && agents[a.parent];
    a.cwd = par ? par.cwd || REPO : fs0[0];
    a.dirs = fs0.filter((d) => d !== a.cwd);
  }
  const cwd = a.cwd || REPO;
  const args = [...BASE_ARGS, ...(a.dirs?.length ? ['--add-dir', ...a.dirs] : []), '--model', a.model, ...(a.effort ? ['--effort', a.effort] : []), ...(a.permMode ? ['--permission-mode', a.permMode] : []), '--mcp-config', mcpConfig(a.id), '--append-system-prompt', PAGES_PROMPT];
  if (fork) args.push('--resume', fork, '--fork-session');   // new session id, parent's history
  else if (resume) args.push('--resume', a.sessionId);      // same session, picks up where it stopped
  else { a.sessionId = crypto.randomUUID(); args.push('--session-id', a.sessionId); }

  const child = spawn(CLAUDE, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
  // stopped: who ended it on purpose ('user', 'server', 'delete'); null means it ended by itself.
  const p = procs[a.id] = { child, busy: false, bg: [], queue: [], tools: {}, subs: {}, lastResult: null, stopped: null, fx: live };
  a.pid = child.pid;
  a.cmd = [CLAUDE, ...args.map((x) => (/[\s"{]/.test(x) ? `'${x}'` : x))].join(' ');
  a.log = logPath(a.id).replace(os.homedir(), '~');
  pocLine(a, p, { type: 'poc', subtype: 'spawn', resume: fork || (resume ? a.sessionId : null), fork: !!fork, at: Date.now() });
  save(a.wf);

  // The log is appended across restarts, never truncated: raw stdout lines plus Floss's own "poc" lines.
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    if (a.gone) return;
    if (answered(p, line)) return; // the answer to a read Floss asked for (a task's output) is not part of the chat
    fs.appendFileSync(logPath(a.id), line + '\n');
    onLine(a, p, line);
  });
  readline.createInterface({ input: child.stderr }).on('line', (line) => {
    if (!a.gone) pocLine(a, p, { type: 'poc', subtype: 'stderr', line, at: Date.now() });
  });
  child.stdin.on('error', () => {}); // EPIPE after exit is reported by 'close'
  // Ask for the slash commands with their descriptions (init only lists names); the answer is a control_response.
  child.stdin.write(JSON.stringify({ type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'initialize' } }) + '\n');
  // 'close' (not 'exit') so every stdout line is logged before the exit line.
  child.on('close', (code, signal) => {
    delete procs[a.id];
    a.pid = null;
    delete a.rc; // the connection died with the process
    if (a.gone) return;
    pocLine(a, p, { type: 'poc', subtype: 'exit', code, signal, by: p.stopped, at: Date.now() });
    // Messages still queued wait for the next resume instead of being dropped.
    if (p.queue.length) waiting[a.id] = [...p.queue, ...(waiting[a.id] || [])];
    touch(a);
    save(a.wf);
  });
}
// /model: a running process switches without losing its session; a stopped one takes it from a.model and a.effort on resume.
export function setModel(a, { model, effort }) {
  const p = procs[a.id], ask = (request) => p.child.stdin.write(JSON.stringify({ type: 'control_request', request_id: crypto.randomUUID(), request }) + '\n');
  a.model = model;
  if (effort) a.effort = effort;
  if (p) { ask({ subtype: 'set_model', model }); if (effort) ask({ subtype: 'apply_flag_settings', settings: { effortLevel: effort } }); }
  touch(a); save(a.wf);
}
// /rc: connect the running process to claude.ai (Remote Control) or disconnect it. a.rc is the session's claude.ai link while
// connected; not saved, since a restarted process starts disconnected.
export async function setRemote(a, on) {
  const r = await askCli(a, { subtype: 'remote_control', enabled: on });
  if (on) a.rc = r.session_url; else delete a.rc;
  touch(a);
}
// Shift+Tab: the mode you pick is kept (permMode) and given to every later start; a running process switches now. Its
// status event then reports the mode, which is what the chat shows (a.mode).
export async function setMode(a, mode) {
  if (procs[a.id]) await askCli(a, { subtype: 'set_permission_mode', mode });
  a.permMode = mode;
  touch(a); save(a.wf);
}
// Ends the current turn like Esc in Claude Code; the process and its session stay. The CLI answers with a
// control_response and then a result with subtype error_during_execution.
export function interruptAgent(a) {
  const p = procs[a.id];
  if (!p || !p.busy || p.interrupted) return;
  p.child.stdin.write(JSON.stringify({ type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'interrupt' } }) + '\n');
  pocLine(a, p, { type: 'poc', subtype: 'interrupt', at: Date.now() });
}
// A control request whose answer the caller needs: resolves with the CLI's response, rejects with its error or after 5 s.
// The answer is not logged (see answered), so polling a task's output does not grow the agent's log.
export function askCli(a, request) {
  const p = procs[a.id];
  if (!p) return Promise.reject(Object.assign(new Error("The agent's process has ended"), { code: 409 }));
  const id = crypto.randomUUID(), waits = p.waits ||= {};
  return new Promise((ok, no) => {
    const t = setTimeout(() => { delete waits[id]; no(new Error('claude did not answer')); }, 5000);
    waits[id] = (r) => { clearTimeout(t); delete waits[id]; if (r.subtype === 'success') ok(r.response || {}); else no(new Error(r.error || 'claude refused')); };
    p.child.stdin.write(JSON.stringify({ type: 'control_request', request_id: id, request }) + '\n');
  });
}
function answered(p, line) {
  if (!p.waits || !line.includes('"control_response"')) return false;
  let ev; try { ev = JSON.parse(line); } catch { return false; }
  const r = ev.type === 'control_response' && ev.response, w = r && p.waits[r.request_id];
  if (w) w(r);
  return !!w;
}
// Stops one background task (a shell, a background sub-agent). Logged first, so the chat says so on replay too: the CLI reports
// the task gone before it answers the request.
export async function stopTask(a, task) {
  const p = procs[a.id];
  if (p) pocLine(a, p, { type: 'poc', subtype: 'stoptask', task, at: Date.now() });
  try { await askCli(a, { subtype: 'stop_task', task_id: task }); }
  catch (e) { if (p && p.stopping) p.stopping.delete(task); throw e; }
}
export function stopAgent(a) {
  const p = procs[a.id];
  if (!p) return;
  p.stopped = 'user';
  p.child.kill('SIGTERM');
}
