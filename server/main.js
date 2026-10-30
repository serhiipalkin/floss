// Throwaway POC: a small multi-agent orchestrator on top of the real Claude Code CLI.
// Zero dependencies. Run: node server/main.js  ->  http://localhost:3100
//
// Every agent we own is its own `claude -p` process (stream-json in and out). Built-in sub-agents that
// Claude Code starts itself (Agent tool) are tracked from the parent's stream. All state lives here;
// the page gets a snapshot plus incremental patches over SSE. Workflow metadata and every agent's raw log are kept
// under ~/.lookout/<repo>/; on start the chats are rebuilt from the logs and agents come back stopped, resumed on demand.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { spawn, execFile, execFileSync } from 'node:child_process';

const PORT = +process.env.POC_PORT || 3100;
const CLAUDE = process.env.CLAUDE_BIN || 'claude';
const REPO = path.resolve(import.meta.dirname, '..');
const WEB = path.join(REPO, 'web');
// One folder per repo: index.json (id counters), workflows/<wf>.json (metadata, no chat text), logs/<agent>.jsonl,
// images/<sha256>.<ext> (images you attached; chat items refer to them by file name), trash/.
const HOME = path.join(process.env.POC_HOME || path.join(os.homedir(), '.lookout'), REPO.replace(/[^a-zA-Z0-9]/g, '-'));
const WF_DIR = path.join(HOME, 'workflows');
const LOG_DIR = path.join(HOME, 'logs');
const TRASH = path.join(HOME, 'trash');
const IMG_DIR = path.join(HOME, 'images');
// Visual templates: a visual you liked, saved to build later pages from. Global ones are shared by every repo's workflows
// (~/.lookout/templates/), a workflow's own sit under its repo folder (templates/<wf-id>/). Each is <slug>.html plus <slug>.json { name, desc, from, created }; desc says what it is for.
const TPL_GLOBAL = path.join(process.env.POC_HOME || path.join(os.homedir(), '.lookout'), 'templates');
const TPL_WF = path.join(HOME, 'templates');
// The image types and per-image size the Anthropic API accepts.
const IMG_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
const IMG_MAX = 5 * 1024 * 1024;
const DEFAULT_MODEL = process.env.POC_MODEL || 'haiku';
const MODELS = ['haiku', 'sonnet', 'opus'];
const RELAY = path.join(REPO, 'mcp', 'relay.js');

// Permissions come from the user's own Claude Code settings (~/.claude/settings.json and the repo's), so agents edit
// and run commands the way a terminal session does: its defaultMode, allow/deny rules, hooks and plugins apply. What
// would prompt in a terminal comes to Lookout instead (--permission-prompt-tool stdio, a can_use_tool control_request)
// and waits in the chat for Allow or Deny. "Agent" is the sub-agent tool (init calls it "Task");
// the two lookout tools come from mcp-relay.js, passed to each process with --mcp-config.
const ALLOWED = 'Agent,mcp__lookout__list_agents,mcp__lookout__send_to';
const BASE_ARGS = [
  '-p',
  '--input-format', 'stream-json',
  '--output-format', 'stream-json',
  '--verbose',
  '--forward-subagent-text',              // built-in sub-agents' text arrives with parent_tool_use_id
  '--allowedTools', ALLOWED,              // these run without prompting, on top of the user's rules
  '--permission-prompt-tool', 'stdio',    // permission prompts come to us as control_requests
  '--setting-sources', 'user,project,local',
  '--strict-mcp-config',                  // only the lookout relay, no other MCP servers
  // Sessions are persisted (no --no-session-persistence) so "New sub-agent" can fork them.
];

// ---------- state ----------
const agents = {};   // id -> public agent record (sent to the page)
const procs = {};    // id -> private process state for agents we own
const links = [];    // { from, to, n } agent-to-agent messages sent with send_to
// A workflow contains its agents, their chats and the phase views; agents only see and message agents in their own workflow.
const workflows = {}; // id -> { id, name, dirs, created, phase, openChats, hue }; hue colors its top bar
// A workflow's folders: its dirs, else (none given) the lookout repo. Its agents start in the first and get the rest as --add-dir,
// and its Files, Tasks and @ menu show only these, so one workflow never sees another's (or lookout's) folders.
const wfFolders = (w) => (w.dirs && w.dirs.length ? w.dirs : [REPO]);
const waiting = {};   // id -> [{ text, item, i }] messages for an agent that is not running, written when it resumes
// Slash commands the CLI accepts ({ name, description, argumentHint }), for the composer's autocomplete. Every process is
// asked with an `initialize` control request; the latest answer is kept in commands.json so it is there after a restart.
const CMD_FILE = path.join(HOME, 'commands.json');
let commands = [];
// The editor the floating panel's Edit button opens a file in: a command line where {file} is the file (added at the end when
// missing). Kept in the store's settings.json, changed from the page.
const SETTINGS = path.join(HOME, 'settings.json');
let editor = 'neovide {file}';
try { editor = JSON.parse(fs.readFileSync(SETTINGS, 'utf8')).editor || editor; } catch {}
try { commands = JSON.parse(fs.readFileSync(CMD_FILE, 'utf8')); } catch {}
let wfSeq = 0;
let closing = false;   // shutting down: nothing new is spawned
// Folders typed by the user: one per line or as an array; ~ expands; each must be an existing directory.
function cleanDirs(v) {
  const list = (Array.isArray(v) ? v : String(v || '').split('\n')).map((d) => String(d).trim()).filter(Boolean)
    .map((d) => path.resolve(REPO, d.replace(/^~(?=$|\/)/, os.homedir())));
  const bad = list.filter((d) => { try { return !fs.statSync(d).isDirectory(); } catch { return true; } });
  if (bad.length) throw new Error(`Not a folder: ${bad.join(', ')}`);
  return [...new Set(list)];
}
// The hue (of 24, 15° apart) farthest from every other workflow's, so each top bar stands apart from the rest.
function pickHue() {
  const used = Object.values(workflows).map((w) => w.hue).filter(Number.isFinite), gap = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
  let best = 195, far = -1;
  for (let h = 195; h < 195 + 360; h += 15) { const d = Math.min(360, ...used.map((u) => gap(h % 360, u))); if (d > far) { far = d; best = h % 360; } }
  return best;
}
const okHue = (h) => Number.isInteger(h) && h >= 0 && h < 360;
function newWorkflow(name, dirs, hue) {
  const w = { id: `wf-${++wfSeq}`, name: clip(String(name || '').trim() || `Workflow ${wfSeq}`, 60), dirs: cleanDirs(dirs), created: Date.now(), phase: 0, openChats: [], hue: okHue(hue) ? hue : pickHue() };
  workflows[w.id] = w;
  emit({ t: 'workflows', workflows: Object.values(workflows) });
  save(w.id);
  return w;
}
const clients = new Set();
let seq = 0;

let replaying = false; // rebuilding chats from the logs: no patches, no saves, nothing written to a process
let clock = null;      // while replaying, the time of the log line being read; live items use the wall clock

const pub = (a) => { const { items, ...meta } = a; return meta; };
function emit(patch) {
  if (replaying) return;
  const data = `data: ${JSON.stringify(patch)}\n\n`;
  for (const res of clients) res.write(data);
}
const touch = (a) => emit({ t: 'agent', a: pub(a) });
function addItem(a, item) {
  item.at = clock ?? Date.now();
  a.items.push(item);
  emit({ t: 'item', id: a.id, i: a.items.length - 1, item });
  return a.items.length - 1;
}
const updItem = (a, i) => emit({ t: 'item', id: a.id, i, item: a.items[i] });
const clip = (s, n = 400) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n) + '…' : s; };
const rel = (s) => String(s ?? '').split(REPO + '/').join('');

function newAgent(fields) {
  const a = { status: 'working', activity: 'Starting', items: [], created: Date.now(), ...fields };
  agents[a.id] = a;
  touch(a);
  save(a.wf);
  return a;
}
const snapshot = () => ({ t: 'snapshot', agents: Object.values(agents), links, workflows: Object.values(workflows), visuals, docs, repos, changes, runs: Object.values(runs).map(runPub), templates, repo: REPO, editor, commands, models: MODELS, defaultModel: DEFAULT_MODEL, store: HOME.replace(os.homedir(), '~') });

// ---------- store ----------
// Written on every metadata change, debounced, atomically (tmp file + rename). Chats are not stored: they come back from the logs.
const FIELDS = ['id', 'kind', 'wf', 'parent', 'owner', 'toolUseId', 'subtype', 'prompt', 'sessionId', 'forkedFrom', 'model', 'cwd', 'dirs', 'title', 'task', 'phase', 'created', 'usage'];
const dirty = new Set();
let saveTimer = null;
function save(wf) {
  if (replaying || !workflows[wf]) return;
  dirty.add(wf);
  if (!saveTimer) saveTimer = setTimeout(flush, 200);
}
function writeAtomic(file, v) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(v, null, 1));
  fs.renameSync(tmp, file);
}
function wfFile(w) {
  const mine = Object.values(agents).filter((a) => a.wf === w.id), ids = new Set(mine.map((a) => a.id));
  return {
    ...w,
    agents: mine.map((a) => Object.fromEntries(FIELDS.filter((k) => a[k] !== undefined).map((k) => [k, a[k]]))),
    links: links.filter((l) => ids.has(l.from) || ids.has(l.to)),
    // Messages accepted but not yet written to a process: queued behind a busy turn, or waiting for a stopped agent.
    pending: mine.flatMap((a) => [...(procs[a.id] ? procs[a.id].queue : []), ...(waiting[a.id] || [])].map((q) => ({ agent: a.id, text: q.text, item: q.item }))),
  };
}
function flush() {
  clearTimeout(saveTimer); saveTimer = null;
  for (const id of dirty) if (workflows[id]) writeAtomic(path.join(WF_DIR, `${id}.json`), wfFile(workflows[id]));
  dirty.clear();
  writeAtomic(path.join(HOME, 'index.json'), { wfSeq, agentSeq: seq });
}
const logPath = (id) => path.join(LOG_DIR, `${id}.jsonl`);

// ---------- processes ----------
function mcpConfig(name) {
  return JSON.stringify({ mcpServers: { lookout: { type: 'stdio', command: process.execPath, args: [RELAY], env: { LOOKOUT_AGENT: name, LOOKOUT_PORT: String(PORT) } } } });
}

// Force the subscription login: never let an API key or token reach a child.
function childEnv() {
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;
  return env;
}
function setCommands(cmds) {
  const next = cmds.filter((c) => !c.name.startsWith('_')).map(({ name, description, argumentHint }) => ({ name, description, argumentHint }));
  if (JSON.stringify(next) !== JSON.stringify(commands)) { commands = next; writeAtomic(CMD_FILE, commands); emit({ t: 'commands', commands }); }
}
// On start every agent is stopped, so a short-lived process (no message, no model call) answers `initialize` for the list.
function fetchCommands() {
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
    child.kill();
  });
  child.stdin.write(JSON.stringify({ type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'initialize' } }) + '\n');
}

// fork: a parent session id to branch from. resume: continue this agent's own session after it stopped.
function spawnAgent(a, { fork, resume } = {}) {
  const env = childEnv();

  // Folders the workflow has right now; an agent keeps the ones it started with, also when resumed. Its cwd is the first of them;
  // a fork starts in its parent's (Claude Code finds a session by its cwd), and one saved without a cwd started in the lookout repo.
  if (!resume) {
    const fs0 = workflows[a.wf] ? wfFolders(workflows[a.wf]) : [REPO], par = fork && agents[a.parent];
    a.cwd = par ? par.cwd || REPO : fs0[0];
    a.dirs = fs0.filter((d) => d !== a.cwd);
  }
  const cwd = a.cwd || REPO;
  const args = [...BASE_ARGS, ...(a.dirs.length ? ['--add-dir', ...a.dirs] : []), '--model', a.model, '--mcp-config', mcpConfig(a.id)];
  if (fork) args.push('--resume', fork, '--fork-session');   // new session id, parent's history
  else if (resume) args.push('--resume', a.sessionId);      // same session, picks up where it stopped
  else { a.sessionId = crypto.randomUUID(); args.push('--session-id', a.sessionId); }

  const child = spawn(CLAUDE, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
  // stopped: who ended it on purpose ('user', 'server', 'delete'); null means it ended by itself.
  const p = procs[a.id] = { child, busy: false, bg: [], queue: [], tools: {}, subs: {}, lastResult: null, stopped: null };
  a.pid = child.pid;
  a.cmd = [CLAUDE, ...args.map((x) => (/[\s"{]/.test(x) ? `'${x}'` : x))].join(' ');
  a.log = logPath(a.id).replace(os.homedir(), '~');
  pocLine(a, p, { type: 'poc', subtype: 'spawn', resume: fork || (resume ? a.sessionId : null), fork: !!fork, at: Date.now() });
  save(a.wf);

  // The log is appended across restarts, never truncated: raw stdout lines plus Lookout's own "poc" lines.
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    if (a.gone) return;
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
    if (a.gone) return;
    pocLine(a, p, { type: 'poc', subtype: 'exit', code, signal, by: p.stopped, at: Date.now() });
    // Messages still queued wait for the next resume instead of being dropped.
    if (p.queue.length) waiting[a.id] = [...p.queue, ...(waiting[a.id] || [])];
    touch(a);
    save(a.wf);
  });
}

// A stopped agent comes back with `claude --resume <its session>`: same model, tools and the folders it started with.
function resumeAgent(a) {
  if (a.kind === 'builtin') throw new Error(`Started by ${a.owner}; message it through its parent`);
  if (!a.sessionId) throw new Error(`${a.id} has no saved session to resume`);
  if (closing) throw new Error('The server is shutting down');
  spawnAgent(a, { resume: true });
  const p = procs[a.id];
  p.queue = waiting[a.id] || [];
  delete waiting[a.id];
  next(a, p);
}

// Lookout's own lines in an agent's log: process start and end, stderr, and every message written to stdin with how the
// chat shows it. Live they are logged and applied; on restart the same onPoc applies them again, so the chat comes back the same.
function pocLine(a, p, ev) {
  fs.appendFileSync(logPath(a.id), JSON.stringify(ev) + '\n');
  onPoc(a, p, ev);
}
function onPoc(a, p, ev) {
  if (ev.subtype === 'spawn') {
    asksEnd(a, p); // left open by a server that stopped without logging the exit
    Object.assign(p, { busy: false, bg: [], tools: {}, lastResult: null });
    const resumed = ev.resume && !ev.fork;
    if (resumed) addItem(a, { k: 'note', text: 'Resumed its saved session' });
    a.status = 'working'; a.activity = resumed ? 'Resuming' : 'Starting'; touch(a);
  } else if (ev.subtype === 'stdin') {
    addItem(a, { ...ev.item, text: ev.text });
    p.busy = true;
    a.status = 'working'; a.activity = 'Thinking'; touch(a);
  } else if (ev.subtype === 'interrupt') {
    p.interrupted = true;
    a.activity = 'Stopping the turn'; touch(a);
  } else if (ev.subtype === 'stderr') {
    addItem(a, { k: 'note', text: 'stderr: ' + clip(ev.line, 300) });
  } else if (ev.subtype === 'permit') {
    askEnd(a, p, ev.rid, ev.state);
  } else if (ev.subtype === 'exit') {
    asksEnd(a, p);
    a.status = ev.by ? 'stopped' : ev.code === 0 ? 'done' : 'error';
    a.activity = ev.by === 'server' ? 'Stopped with the server' : ev.by ? 'Stopped' : `Process ended (${ev.code ?? ev.signal})`;
    p.busy = false;
    for (const id of Object.values(p.subs)) if (agents[id] && agents[id].status === 'working') { agents[id].status = 'done'; agents[id].activity = 'Parent process ended'; touch(agents[id]); }
    addItem(a, { k: 'note', text: a.activity });
    touch(a);
  }
}

// One log line, live from stdout or replayed from the file.
function onLine(a, p, line) {
  let ev;
  try { ev = JSON.parse(line); } catch { return addItem(a, { k: 'note', text: 'Unparsed: ' + clip(line, 200) }); }
  if (p.replay) clock = Date.parse(ev.timestamp) || ev.at || clock; // assistant/user events carry a timestamp, poc lines `at`
  try { if (ev.type === 'poc') onPoc(a, p, ev); else onEvent(a, p, ev); } catch (e) { console.error(a.id, 'event handler failed:', e); }
}

// Attached images, given as { type, data (base64) }, are saved once under images/ by content hash; returns their file names.
function saveImages(list) {
  if (!Array.isArray(list)) return [];
  return list.map((im) => {
    const ext = IMG_TYPES[im && im.type];
    if (!ext) throw new Error('Attach a PNG, JPEG, GIF or WebP image');
    const buf = Buffer.from(String(im.data || ''), 'base64');
    if (!buf.length) throw new Error('An attached image is empty');
    if (buf.length > IMG_MAX) throw new Error('Each image must be 5 MB or smaller');
    const name = `${crypto.createHash('sha256').update(buf).digest('hex').slice(0, 32)}.${ext}`;
    const file = path.join(IMG_DIR, name);
    if (!fs.existsSync(file)) fs.writeFileSync(file, buf);
    return name;
  });
}
const imgType = (name) => Object.keys(IMG_TYPES).find((t) => name.endsWith('.' + IMG_TYPES[t]));
// Message content: plain text, or image blocks followed by the text when images are attached (item.imgs).
function content(text, imgs) {
  if (!imgs || !imgs.length) return text;
  const blocks = imgs.map((n) => ({ type: 'image', source: { type: 'base64', media_type: imgType(n), data: fs.readFileSync(path.join(IMG_DIR, n)).toString('base64') } }));
  return text ? [...blocks, { type: 'text', text }] : blocks;
}

// Write to stdin; the stdin log line adds the chat item, so a replay shows exactly what was sent and by whom.
// The log line keeps only the image file names, not their data.
function write(a, text, item) {
  const p = procs[a.id];
  p.child.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: content(text, item.imgs) } }) + '\n');
  pocLine(a, p, { type: 'poc', subtype: 'stdin', text, item, at: Date.now() });
  save(a.wf);
}

// Deliver a user-role message into an agent's stdin, or queue it until its turn (and background work) ends.
// A stopped agent is resumed first. `item` is how the chat shows it: { k, from, via, shown, connect }.
function deliver(a, text, item) {
  if (!procs[a.id]) resumeAgent(a);
  const p = procs[a.id];
  const queued = p.busy;
  if (queued) p.queue.push({ text, item, i: addItem(a, { ...item, text, queued }) });
  else write(a, text, item);
  save(a.wf);
  return { queued };
}

function next(a, p) {
  const n = p.queue.shift();
  if (!n) return;
  // Move the message to where it is actually read: hide the queued copy, the stdin line appends it again.
  if (n.i != null) { a.items[n.i].queued = false; a.items[n.i].moved = true; updItem(a, n.i); }
  write(a, n.text, { ...n.item, wasQueued: true });
}

function onIdle(a, p) {
  a.status = 'waiting';
  a.activity = 'Waiting for a message';
  touch(a);
  if (p.replay) return; // results and queued messages were delivered when it ran; they are in the targets' logs
  // A forked sub-agent's turn result goes back to its parent (resumed if stopped), like a built-in sub-agent's tool_result.
  if (a.kind === 'fork' && p.lastResult != null && agents[a.parent]) {
    const text = `Result from sub-agent ${a.id}: ${p.lastResult}`;
    p.lastResult = null;
    try { deliver(agents[a.parent], text, { k: 'msg', from: a.id, via: 'result' }); }
    catch (e) { addItem(a, { k: 'note', text: `Result not delivered to ${a.parent}: ${e.message}` }); }
  }
  next(a, p);
}

// ---------- stream-json events -> agents ----------
function builtinFor(a, p, toolUseId, parentId, input = {}) {
  if (p.subs[toolUseId]) return agents[p.subs[toolUseId]];
  const id = `${a.id}~${toolUseId.slice(-6)}`;
  p.subs[toolUseId] = id;
  if (agents[id]) return agents[id]; // restored from its workflow file; replaying the parent's log fills its chat
  return newAgent({ id, kind: 'builtin', wf: a.wf, owner: a.id, parent: parentId, toolUseId, title: input.description || 'Sub-agent', subtype: input.subagent_type, prompt: input.prompt, model: input.model || a.model });
}

function toolLabel(name, input = {}) {
  if (name.startsWith('mcp__lookout__')) return `${name.slice(14)}${input.agent ? ' → ' + input.agent : ''}${input.text ? ': ' + clip(input.text, 120) : ''}`;
  const v = input.file_path || input.pattern || input.path || input.description || '';
  return `${name} ${rel(v)}${name === 'Grep' && input.path && v !== input.path ? ' in ' + rel(input.path) : ''}`;
}

function onEvent(a, p, ev) {
  const cmds = ev.type === 'control_response' && ev.response && ev.response.response && ev.response.response.commands;
  if (cmds) { if (!replaying) setCommands(cmds); return; }
  if (ev.type === 'control_request' && ev.request && ev.request.subtype === 'can_use_tool') return askAdd(a, p, ev.request_id, ev.request);
  if (ev.type === 'control_cancel_request') return askEnd(a, p, ev.request_id, 'withdrawn');
  if (ev.type === 'conversation_reset') {
    // /clear: the CLI starts a new conversation (the next init brings its session id), so the chat starts over too.
    // Messages still queued for a later turn stay.
    a.items = p.queue.map((q, n) => { const it = a.items[q.i]; q.i = n; return it; });
    p.tools = {};
    return emit({ t: 'items', id: a.id, items: a.items });
  }
  if (ev.type === 'system') {
    if (ev.subtype === 'init') {
      // Emitted again every turn; a fork learns its new session id here. An agent saved without a cwd was started in the lookout
      // repo whatever its workflow, so that cwd says nothing about where it works.
      if (a.cwd) place(a, ev.cwd);
      if (a.sessionId !== ev.session_id || !a.cliModel) { a.sessionId = ev.session_id; a.cliModel = ev.model; a.auth = ev.apiKeySource; touch(a); save(a.wf); }
    } else if (ev.subtype === 'session_title_changed' && ev.title && !replaying) {
      // /rename in the chat renames its chat too, as in the VS Code extension. Not on replay: a later rename in Lookout stays.
      a.title = clip(String(ev.title).trim(), 80); touch(a); save(a.wf);
    } else if (ev.subtype === 'background_tasks_changed') {
      p.bg = ev.tasks || [];
    } else if (ev.subtype === 'task_started' && ev.tool_use_id && ev.task_type === 'local_agent') {
      // Bash commands report task events too (task_type local_bash); they are tool calls, not sub-agents.
      const s = builtinFor(a, p, ev.tool_use_id, a.id, { description: ev.description, subagent_type: ev.subagent_type, prompt: ev.prompt });
      s.background = !!ev.is_backgrounded; s.depth = ev.spawn_depth; touch(s);
    } else if (ev.subtype === 'task_progress' && p.subs[ev.tool_use_id]) {
      const s = agents[p.subs[ev.tool_use_id]]; s.activity = ev.description; if (ev.usage) s.usage = ev.usage; touch(s);
    } else if (ev.subtype === 'task_notification' && p.subs[ev.tool_use_id]) {
      const s = agents[p.subs[ev.tool_use_id]];
      s.status = ev.status === 'completed' ? 'done' : 'error';
      s.activity = ev.status === 'completed' ? 'Finished' : `Ended: ${ev.status}`;
      s.usage = ev.usage;
      save(a.wf);
      const last = [...s.items].reverse().find((x) => x.k === 'text');
      if (last && ev.summary && last.text.trim() === ev.summary.trim()) { last.fin = true; updItem(s, s.items.indexOf(last)); }
      else if (ev.summary) addItem(s, { k: 'text', text: ev.summary, fin: true });
      touch(s);
    }
    return;
  }
  if (ev.type === 'assistant') {
    const who = ev.parent_tool_use_id ? agents[p.subs[ev.parent_tool_use_id]] : a;
    if (!who) return;
    for (const b of ev.message.content || []) {
      if (b.type === 'text' && b.text.trim()) { addItem(who, { k: 'text', text: b.text }); who.activity = clip(b.text, 160); touch(who); }
      if (b.type !== 'tool_use') continue;
      if (b.name === 'Agent' || b.name === 'Task') {
        const s = builtinFor(a, p, b.id, who.id, b.input);
        addItem(who, { k: 'spawn', ref: s.id, text: s.title, subtype: s.subtype });
      } else {
        const i = addItem(who, { k: 'tool', name: b.name, text: toolLabel(b.name, b.input) });
        toolPlaces(who, b.input || {});
        p.tools[b.id] = { id: who.id, i };
        who.activity = toolLabel(b.name, b.input); touch(who);
      }
    }
    return;
  }
  if (ev.type === 'user' && Array.isArray(ev.message.content)) {
    for (const b of ev.message.content) {
      if (b.type !== 'tool_result') continue;
      const t = p.tools[b.tool_use_id];
      if (t) {
        const it = agents[t.id].items[t.i];
        const c = b.content;
        it.ok = !b.is_error;
        it.out = clip(Array.isArray(c) ? c.filter((x) => x.type === 'text').map((x) => x.text).join('\n') : c, 300);
        updItem(agents[t.id], t.i);
      } else if (p.subs[b.tool_use_id] && b.is_error) {
        const s = agents[p.subs[b.tool_use_id]]; s.status = 'error'; s.activity = 'Failed'; touch(s);
      }
    }
    return;
  }
  if (ev.type === 'result') {
    const u = ev.usage || {};
    a.usage = { cost: ev.total_cost_usd, turns: ev.num_turns, ms: ev.duration_ms, in: u.input_tokens, out: u.output_tokens, cacheRead: u.cache_read_input_tokens, cacheWrite: u.cache_creation_input_tokens, subagents: ev.subagent_stats && ev.subagent_stats.spawned };
    p.lastResult = ev.result;
    save(a.wf);
    // Mark the matching text as the turn's final answer instead of repeating it.
    const last = [...a.items].reverse().find((x) => x.k === 'text');
    if (last && String(last.text).trim() === String(ev.result).trim()) { last.fin = true; updItem(a, a.items.indexOf(last)); }
    else if (ev.result) addItem(a, { k: 'text', text: ev.result, fin: true });
    // An interrupted turn ends with is_error and subtype error_during_execution.
    if (p.interrupted) { p.interrupted = false; addItem(a, { k: 'note', text: 'Turn stopped by you' }); }
    else if (ev.is_error) addItem(a, { k: 'note', text: `Turn ended with an error: ${ev.subtype}` });
    // With background sub-agents still running, the CLI starts another turn when they finish.
    if (p.bg.length === 0) { p.busy = false; onIdle(a, p); }
    else { a.activity = `Waiting for ${p.bg.length} background sub-agent${p.bg.length > 1 ? 's' : ''}`; touch(a); }
  }
}

// ---------- actions ----------
const pickModel = (m, d = DEFAULT_MODEL) => (MODELS.includes(m) ? m : d);

function createTop({ task, model, wf, images, tpls: tids }) {
  if (!workflows[wf]) throw new Error('Pick a workflow first');
  const imgs = saveImages(images), t = useTemplates(tids, wf); // before spawning, so a bad image or template leaves no agent behind
  // phase: the view it was started on; the page lists its docs and visuals on that view.
  const a = newAgent({ id: `agent-${++seq}`, kind: 'top', wf, parent: null, phase: workflows[wf].phase || 0, title: clip(task, 80), task, model: pickModel(model) });
  spawnAgent(a);
  deliver(a, `[Lookout: you are ${a.id}. Other agents may message you; reach them with the lookout tools list_agents and send_to.]\n\n${t.text}${task}`, { k: 'user', from: 'you', shown: task, ...(imgs.length && { imgs }), ...(t.tpls.length && { tpls: t.tpls }) });
  return a;
}

function createFork(parent, { task, model }) {
  if (!parent || parent.kind === 'builtin') throw new Error('Only agents started here can have forked sub-agents');
  if (!parent.sessionId) throw new Error(`${parent.id} has no session yet`);
  const a = newAgent({ id: `agent-${++seq}`, kind: 'fork', wf: parent.wf, parent: parent.id, title: clip(task, 80), task, model: pickModel(model, parent.model), forkedFrom: parent.sessionId });
  spawnAgent(a, { fork: parent.sessionId });
  deliver(a, `You are ${a.id}, a sub-agent of ${parent.id}, forked from its conversation so you share its context so far. You are not ${parent.id}. Do this task and reply with a concise result; your final reply is sent to ${parent.id} automatically.\n\nTask: ${task}`, { k: 'user', from: 'you', shown: task });
  return a;
}

function relay({ from, to, text }) {
  const src = agents[from], dst = agents[to];
  if (!dst || dst.kind === 'builtin') throw Object.assign(new Error(`No agent named "${to}". Call list_agents for the names.`), { code: 404 });
  if (to === from) throw Object.assign(new Error('That is you.'), { code: 400 });
  if (src && src.wf !== dst.wf) throw Object.assign(new Error(`${to} is in another workflow.`), { code: 403 });
  let l = links.find((x) => x.from === from && x.to === to);
  if (!l) links.push((l = { from, to, n: 0 }));
  l.n++;
  emit({ t: 'links', links });
  save(dst.wf);
  return deliver(dst, `Message from ${src ? src.id : from}: ${text}`, { k: 'msg', from, via: 'send_to' });
}

function connect(a, { to, text }) {
  const other = agents[to];
  if (!other || other.kind === 'builtin' || to === a.id) throw new Error('Pick another agent started here');
  if (other.wf !== a.wf) throw new Error(`${other.id} is in another workflow`);
  return deliver(a, `Please coordinate with ${other.id} (${other.title}). Message it with the lookout send_to tool, agent "${other.id}". ${text}`, { k: 'user', from: 'you', shown: `Coordinate with ${other.id}: ${text}`, connect: other.id });
}

// Ends the current turn like Esc in Claude Code; the process and its session stay. The CLI answers with a
// control_response and then a result with subtype error_during_execution.
function interruptAgent(a) {
  const p = procs[a.id];
  if (!p || !p.busy || p.interrupted) return;
  p.child.stdin.write(JSON.stringify({ type: 'control_request', request_id: crypto.randomUUID(), request: { subtype: 'interrupt' } }) + '\n');
  pocLine(a, p, { type: 'poc', subtype: 'interrupt', at: Date.now() });
}

// Permission prompts: the CLI asks before a tool call your settings don't allow, and the turn waits for the answer.
// The chat shows each one (k 'ask') until it is answered; p.asks: request id -> { i (its chat item), input, sugg }.
// state: 'open', then 'allowed', 'always' (allowed, with the CLI's suggested rule saved), 'denied', 'withdrawn' or 'ended'.
function askWhat(r) {
  const x = r.input || {};
  return clip(String(x.command || x.file_path || x.notebook_path || x.path || x.url || x.pattern || x.query || JSON.stringify(x)), 600);
}
function askAdd(a, p, rid, r) {
  const sugg = Array.isArray(r.permission_suggestions) && r.permission_suggestions.length ? r.permission_suggestions : null;
  const i = addItem(a, { k: 'ask', rid, tool: r.tool_name, what: askWhat(r), why: r.description || r.title || r.decision_reason || '', always: !!sugg, state: 'open' });
  (p.asks ||= {})[rid] = { i, input: r.input, sugg };
  a.activity = `Waiting for you: allow ${r.tool_name}?`; touch(a);
}
function askEnd(a, p, rid, state) {
  const q = p.asks && p.asks[rid];
  if (!q) return;
  delete p.asks[rid];
  a.items[q.i].state = state; updItem(a, q.i);
  if (!Object.keys(p.asks).length && a.status === 'working') { a.activity = 'Thinking'; touch(a); }
}
const asksEnd = (a, p) => { for (const rid of Object.keys(p.asks || {})) askEnd(a, p, rid, 'ended'); };
function permit(a, rid, allow, always) {
  const p = procs[a.id], q = p && p.asks && p.asks[rid];
  if (!q) throw new Error('That request is no longer waiting for an answer');
  const response = allow ? { behavior: 'allow', updatedInput: q.input, ...(always && q.sugg ? { updatedPermissions: q.sugg } : {}) } : { behavior: 'deny', message: 'The user denied this in Lookout' };
  p.child.stdin.write(JSON.stringify({ type: 'control_response', response: { subtype: 'success', request_id: rid, response } }) + '\n');
  pocLine(a, p, { type: 'poc', subtype: 'permit', rid, state: allow ? (always && q.sugg ? 'always' : 'allowed') : 'denied', at: Date.now() });
}

function stopAgent(a) {
  const p = procs[a.id];
  if (!p) return;
  p.stopped = 'user';
  p.child.kill('SIGTERM');
}

// Stops the workflow's processes and moves its file and its agents' logs to trash/. Claude Code's own sessions stay.
function deleteWorkflow(w) {
  flush();
  const mine = Object.values(agents).filter((a) => a.wf === w.id), ids = new Set(mine.map((a) => a.id));
  for (const a of mine) { a.gone = true; const p = procs[a.id]; if (p) { p.stopped = 'delete'; p.child.kill('SIGTERM'); } }
  const dir = path.join(TRASH, `${w.id}-${Date.now()}`);
  fs.mkdirSync(path.join(dir, 'logs'), { recursive: true });
  const move = (from, to) => { try { fs.renameSync(from, to); } catch (e) { if (e.code !== 'ENOENT') throw e; } };
  move(path.join(WF_DIR, `${w.id}.json`), path.join(dir, `${w.id}.json`));
  move(path.join(TPL_WF, w.id), path.join(dir, 'templates'));
  for (const a of mine) { if (a.kind !== 'builtin') move(logPath(a.id), path.join(dir, 'logs', `${a.id}.jsonl`)); delete agents[a.id]; delete waiting[a.id]; }
  for (let i = links.length - 1; i >= 0; i--) if (ids.has(links[i].from) || ids.has(links[i].to)) links.splice(i, 1);
  delete workflows[w.id];
  if (!Object.keys(workflows).length) newWorkflow('First workflow');
  emit(snapshot());
  flush();
  return { trash: dir };
}

// Native folder picker. Browsers never reveal a folder's real path, so the server opens the OS dialog (macOS only).
function pickFolders() {
  if (process.platform !== 'darwin') return Promise.reject(Object.assign(new Error('The folder dialog only works on macOS here; type the path instead'), { code: 501 }));
  const script = ['activate', 'set fs to choose folder with prompt "Folders this workflow\'s agents can read" with multiple selections allowed',
    'set out to ""', 'repeat with f in fs', 'set out to out & POSIX path of f & linefeed', 'end repeat', 'return out'];
  return new Promise((resolve, reject) => {
    execFile('osascript', script.flatMap((l) => ['-e', l]), (err, stdout, stderr) => {
      if (err) return /-128/.test(stderr) || err.killed || err.signal ? resolve([]) : reject(new Error('Folder dialog failed: ' + clip(stderr || err.message, 200)));
      resolve(stdout.split('\n').map((x) => x.trim().replace(/\/$/, '')).filter(Boolean));
    });
  });
}

// ---------- visuals and docs ----------
// A visual is a page an agent wrote for the brainstorming visual companion: <root>/.superpowers/brainstorm/<session>/content/*.html,
// where root is the repo or one of a workflow's extra folders. The companion's idle screens (waiting, ready) are skipped.
// Agents write them at any time, so the folders are polled and the page gets the list when it changes.
let visuals = [], docs = [], repos = [], changes = [];
const tcache = {};
function visualTitle(file, name) {
  const h = (fs.readFileSync(file, 'utf8').match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/i) || [])[1];
  const t = h && h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return t || name.replace(/\.html$/, '').replace(/[-_]+/g, ' ');
}
// Who wrote a page: the last agent with a Write or Edit of that path in its chat (items keep the path as toolLabel gave it).
function writers() {
  const w = {};
  for (const a of Object.values(agents)) for (const it of a.items || []) if (it && it.k === 'tool' && (it.name === 'Write' || it.name === 'Edit')) w[it.text.slice(it.name.length + 1)] = a.id;
  return w;
}
// Where files are looked for and shown relative to: every workflow's folders.
const roots = () => [...new Set(Object.values(workflows).flatMap(wfFolders))];
const fileId = (file) => crypto.createHash('md5').update(file).digest('hex').slice(0, 16);
// The title of a page or doc, read again only when the file changes (tcache: file -> { t, title }).
const titled = (file, t, f) => { const c = tcache[file]; if (!c || c.t !== t) tcache[file] = { t, title: f() }; return tcache[file].title; };
function scanVisuals(by) {
  const out = [];
  const ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
  for (const root of roots()) {
    const base = path.join(root, '.superpowers', 'brainstorm');
    for (const s of ls(base)) for (const f of ls(path.join(base, s, 'content'))) {
      if (!f.endsWith('.html') || /^(waiting|ready)\.html$/.test(f)) continue;
      const file = path.join(base, s, 'content', f);
      try {
        const t = fs.statSync(file).mtimeMs;
        out.push({ id: fileId(file), root, repo: root === REPO, file, path: path.relative(root, file), t, title: titled(file, t, () => visualTitle(file, f)), agent: by[rel(file)] || null });
      } catch {}
    }
  }
  return out.sort((a, b) => b.t - a.t);
}
// A doc is a Markdown file an agent created or changed with Write or Edit, so the list comes from the chats, not a folder scan.
// Deleted ones drop out; the root is the deepest of roots() that holds it, else its own folder.
function scanDocs(by) {
  const out = [], rs = roots().sort((a, b) => b.length - a.length);
  for (const [p, agent] of Object.entries(by)) {
    if (!p.endsWith('.md')) continue;
    const file = path.resolve(REPO, p), root = rs.find((r) => file.startsWith(r + path.sep)) || path.dirname(file);
    try {
      const t = fs.statSync(file).mtimeMs, name = path.basename(file);
      out.push({ id: fileId(file), root, repo: root === REPO, file, path: path.relative(root, file), t, title: titled(file, t, () => ((fs.readFileSync(file, 'utf8').match(/^# +(.+?)[ #]*$/m) || [])[1] || name).trim()), agent });
    } catch {}
  }
  return out.sort((a, b) => b.t - a.t);
}
// ---------- repos ----------
// Where agents work: every folder an agent's tool calls point at (file_path / notebook_path / path, a Bash `cd X`, `git -C X`,
// `git worktree add … X`) and its process's cwd (init, every turn), each with the time it was last seen. Kept in memory only;
// a restart rebuilds it by replaying the logs through the same handlers.
const places = {}; // agent id -> { folder: time }
function place(a, p) {
  if (!a || !p || typeof p !== 'string') return;
  const f = path.resolve(a.cwd || REPO, p.replace(/^~(?=$|\/)/, os.homedir()));
  (places[a.id] ||= {})[f] = clock ?? Date.now();
}
const unq = (t) => t.replace(/^(["'])(.*)\1$/, '$2');
function toolPlaces(a, input) {
  for (const k of ['file_path', 'notebook_path', 'path']) place(a, input[k]);
  const c = typeof input.command === 'string' ? input.command : '', arg = `("[^"]+"|'[^']+'|[^\\s;&|)]+)`;
  for (const m of c.matchAll(new RegExp(`(?:^|[\\s;&|(])cd\\s+${arg}`, 'g'))) place(a, unq(m[1]));
  for (const m of c.matchAll(new RegExp(`\\bgit\\s+-C\\s+${arg}`, 'g'))) place(a, unq(m[1]));
  for (const m of c.matchAll(/\bgit\s+worktree\s+add\s+([^;&|\n]+)/g)) {
    const t = m[1].trim().split(/\s+/); // the path is the first word that is not an option (-b/-B/--reason take a value)
    for (let i = 0; i < t.length; i++) { if (/^(-b|-B|--reason)$/.test(t[i])) i++; else if (!t[i].startsWith('-')) { place(a, unq(t[i])); break; } }
  }
}
// The git checkout holding a folder: the nearest folder up with a .git. A .git file means a linked worktree ("gitdir: <repo>/.git/worktrees/<name>"),
// whose main checkout is the parent of its commondir. Branch comes from HEAD (a short hash when detached). Plain fs reads, no git process.
function checkout(f) {
  for (let d = f; ; d = path.dirname(d)) {
    let st; try { st = fs.statSync(path.join(d, '.git')); } catch {}
    if (st) {
      let gitdir = path.join(d, '.git'), main = d;
      try {
        if (st.isFile()) {
          gitdir = path.resolve(d, fs.readFileSync(gitdir, 'utf8').match(/^gitdir:\s*(.+)$/m)[1].trim());
          main = path.dirname(path.resolve(gitdir, fs.readFileSync(path.join(gitdir, 'commondir'), 'utf8').trim()));
        }
        const h = headOf(gitdir, path.join(main, '.git'));
        const top = fs.realpathSync(d); main = fs.realpathSync(main); // git keeps resolved paths; a symlinked folder must still match
        return { top, main, wt: main !== top, branch: h.branch || h.sha.slice(0, 7), sha: h.sha };
      } catch { return null; }
    }
    if (d === path.dirname(d)) return null;
  }
}
// A checkout's HEAD: its branch (null when detached) and commit. Branch refs live in the main .git (loose, else packed-refs).
function headOf(gitdir, common) {
  const head = fs.readFileSync(path.join(gitdir, 'HEAD'), 'utf8').trim(), ref = (head.match(/^ref: (.+)$/) || [])[1];
  if (!ref) return { branch: null, sha: head };
  let sha = ''; try { sha = fs.readFileSync(path.join(common, ref), 'utf8').trim(); } catch { try { sha = (fs.readFileSync(path.join(common, 'packed-refs'), 'utf8').match(new RegExp(`^([0-9a-f]{40}) ${ref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm')) || [])[1] || ''; } catch {} }
  return { branch: ref.replace(/^refs\/heads\//, ''), sha };
}
// How a worktree stands against its main checkout's current commit: ahead = its commits the main checkout lacks (the main one is
// out of date), behind = the reverse. Counted with git off the poll, once per pair of commits; the next poll sends the result.
const divs = {}; // top -> { key, ahead, behind }
function divergence(c) {
  let m; try { m = headOf(path.join(c.main, '.git'), path.join(c.main, '.git')); } catch { return null; }
  const key = `${m.sha} ${c.sha}`, d = divs[c.top];
  if (!m.sha || !c.sha) return null;
  if (!d || d.key !== key) {
    divs[c.top] = { key, ...(d && { ahead: d.ahead, behind: d.behind }) };
    git(c.top, ['rev-list', '--left-right', '--count', `${m.sha}...${c.sha}`]).then((o) => { const [b, a] = o.trim().split(/\s+/).map(Number); if (divs[c.top].key === key) Object.assign(divs[c.top], { ahead: a, behind: b }); }).catch(() => {});
  }
  const x = divs[c.top];
  return x.ahead == null ? null : { base: m.branch || m.sha.slice(0, 7), ahead: x.ahead, behind: x.behind };
}
// One row per checkout and agent, with the last time that agent was seen there; the page merges or groups them.
function scanRepos() {
  const out = [], memo = {};
  for (const [id, seen] of Object.entries(places)) {
    if (!agents[id]) continue;
    const by = {};
    for (const [f, at] of Object.entries(seen)) { const c = (memo[f] ??= checkout(f)); if (c && !(by[c.top] && by[c.top].t >= at)) by[c.top] = { id: fileId(c.top), ...c, agent: id, t: at }; }
    out.push(...Object.values(by));
  }
  for (const r of out) if (r.wt) r.div = divergence(r);
  return out.sort((a, b) => b.t - a.t);
}
// ---------- changed files ----------
// The uncommitted changes (git status, untracked files included) of every checkout in Where agents work, one row per file and agent
// that changed it with Write, Edit or MultiEdit (from its chat's tool items, with how many times and when last); a file no agent's
// tool call changed (Bash: sed -i, mv, a formatter; or someone else) gets one row with no agent and its modified time. Committed
// files drop out, and so do edits made before the file's last commit (since). git status and git log run off the poll, one at a time
// per checkout; the next poll uses the result.
const gitSt = {}; // top -> { busy, files: [{ st, path, since }] | null, since: { 'path': ms } }
function statusOf(top) {
  const s = (gitSt[top] ||= { busy: false, files: null, since: {} });
  if (!s.busy) {
    s.busy = true;
    git(top, ['status', '--porcelain=v1', '-z', '--untracked-files=all']).then(async (o) => {
      const e = o.split('\0'), files = [];
      for (let i = 0; i < e.length && files.length < 2000; i++) {
        if (e[i].length < 4) continue;
        const xy = e[i].slice(0, 2), st = xy === '??' ? 'U' : (xy.trim()[0] || 'M');
        files.push({ st, path: e[i].slice(3) });
        if (/[RC]/.test(xy)) i++; // a rename's or copy's old path follows
      }
      // When each tracked file was last committed (0 for untracked ones), read again only for files new to the list.
      const since = {};
      for (const f of files) since[f.path] = f.st === 'U' ? 0 : s.since[f.path] ?? +(await git(top, ['log', '-1', '--format=%ct', '--', f.path]).catch(() => '0')) * 1000;
      s.since = since; s.files = files.map((f) => ({ ...f, since: since[f.path] }));
    }).catch(() => { s.files = []; }).finally(() => { s.busy = false; });
  }
  return s.files || [];
}
function scanChanges() {
  const out = [], rs = roots().sort((a, b) => b.length - a.length), real = {}, by = {};
  const realDir = (d) => (real[d] ??= (() => { try { return fs.realpathSync(d); } catch { return d; } })()); // git keeps resolved paths
  for (const a of Object.values(agents)) for (const it of a.items || []) {
    if (!it || it.k !== 'tool' || !['Write', 'Edit', 'MultiEdit'].includes(it.name)) continue;
    const p = it.text.slice(it.name.length + 1);
    if (!p) continue;
    const f = path.resolve(REPO, p), k = path.join(realDir(path.dirname(f)), path.basename(f)), e = ((by[k] ||= {})[a.id] ||= []);
    e.push(it.at || 0);
  }
  const tops = new Map(repos.map((r) => [r.top, r]));
  for (const [top, r] of tops) for (const x of statusOf(top)) {
    const file = path.join(top, x.path), root = rs.find((d) => file.startsWith(realDir(d) + path.sep)) || null;
    const base = { file, st: x.st, gone: x.st === 'D', path: x.path, root, rpath: root && path.relative(realDir(root), file), repo: { id: r.id, top, branch: r.branch, wt: r.wt } };
    const ed = Object.entries(by[file] || {}).map(([agent, ts]) => [agent, ts.filter((t) => t > x.since)]).filter(([, ts]) => ts.length);
    if (ed.length) for (const [agent, ts] of ed) out.push({ id: fileId(`${agent}\n${file}`), agent, n: ts.length, t: Math.max(...ts), ...base });
    else { let t = 0; try { t = fs.statSync(file).mtimeMs; } catch {} out.push({ id: fileId(file), agent: null, n: 0, t, ...base }); }
  }
  return out.sort((a, b) => b.t - a.t);
}
// ---------- git graph ----------
// The commit graph of one checkout: a Repos row by its id. Read-only git commands only.
const gitTop = (id) => { const t = (repos.find((r) => r.id === id) || {}).top; if (!t) throw Object.assign(new Error('Repo not found'), { code: 404 }); return t; };
const git = (cwd, args) => new Promise((ok, no) => execFile('git', ['-C', cwd, ...args], { maxBuffer: 64 << 20 }, (e, out, err) => e ? no(new Error(String(err || e.message).trim())) : ok(out)));
// Newest first across every ref (as VS Code's and JetBrains' graphs do); "dirty" counts uncommitted changes, shown as a row above HEAD.
async function gitLog(top, n) {
  const [log, head, st, rem] = await Promise.all([
    git(top, ['log', '--all', '--date-order', `-n${n}`, '--format=%H%x1f%P%x1f%an%x1f%ae%x1f%at%x1f%D%x1f%s%x1e']),
    git(top, ['rev-parse', 'HEAD']).catch(() => ''), git(top, ['status', '--porcelain']).catch(() => ''), git(top, ['remote']).catch(() => '')]);
  const commits = log.split('\x1e').map((l) => l.trim()).filter(Boolean).map((l) => {
    const [h, p, an, ae, at, refs, s] = l.split('\x1f');
    return { h, p: p ? p.split(' ') : [], an, ae, at: at * 1000, refs: refs ? refs.split(', ') : [], s };
  });
  return { top, head: head.trim(), remotes: rem.split('\n').filter(Boolean), dirty: st.split('\n').filter(Boolean).length, commits, more: commits.length === n };
}
// One commit's message and changed files (a merge against its first parent, like `git show --first-parent`); "WORK" is the uncommitted changes.
async function gitCommit(top, h) {
  if (h === 'WORK') {
    const st = await git(top, ['status', '--porcelain', '-uall']);
    return { body: '', files: st.split('\n').filter(Boolean).map((l) => ({ st: l.slice(0, 2).trim(), path: l.slice(3).replace(/^.* -> /, '') })) };
  }
  const [body, num] = await Promise.all([git(top, ['show', '-s', '--format=%B', h]), git(top, ['diff-tree', '--root', '-r', '-m', '--first-parent', '--no-commit-id', '--numstat', h])]);
  return { body: body.trim(), files: num.split('\n').filter(Boolean).map((l) => { const [a, d, ...p] = l.split('\t'); return { a, d, path: p.join('\t') }; }) };
}
const gitDiff = (top, h, f) => h === 'WORK' ? git(top, ['diff', 'HEAD', '--', f]) : git(top, ['diff-tree', '--root', '-p', '-m', '--first-parent', '--no-commit-id', h, '--', f]);
const sha = (h) => { if (h !== 'WORK' && !/^[0-9a-f]{40}$/.test(h || '')) throw new Error('Not a commit hash'); return h; };
// ---------- files ----------
// One folder's entries for the Files block: a folder of the workflow (wfFolders) and a path inside it.
// Folders first, then files, by name; .git and .DS_Store left out, as VS Code's default files.exclude does. Read-only.
const FX_HIDE = new Set(['.git', '.DS_Store']);
function listDir(wf, root, rel) {
  const w = workflows[wf];
  if (!w || !wfFolders(w).includes(root)) throw Object.assign(new Error('Not a folder of this workflow'), { code: 404 });
  const dir = path.resolve(root, rel || '.');
  if (dir !== root && !dir.startsWith(root + path.sep)) throw new Error('Outside the folder');
  return fs.readdirSync(dir, { withFileTypes: true }).filter((e) => !FX_HIDE.has(e.name)).map((e) => {
    let d = e.isDirectory();
    if (e.isSymbolicLink()) try { d = fs.statSync(path.join(dir, e.name)).isDirectory(); } catch {}
    return { n: e.name, d };
  }).sort((a, b) => b.d - a.d || a.n.localeCompare(b.n, undefined, { numeric: true, sensitivity: 'base' }));
}
// Every file under a workflow's folders, for the composer's "@" menu: tracked and untracked files git doesn't ignore, or, outside a
// git checkout, a walk that skips .git and node_modules (at most FIND_MAX files). Kept FIND_TTL ms per folder.
const FIND_MAX = 20000, FIND_TTL = 10000, findCache = {}; // root -> { t, files }
function walkFiles(root) {
  const out = [], walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (out.length >= FIND_MAX) return;
      if (FX_HIDE.has(e.name) || e.name === 'node_modules') continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) { try { walk(p); } catch {} } else out.push(path.relative(root, p));
    }
  };
  walk(root);
  return out;
}
async function findFiles(wf) {
  const w = workflows[wf];
  if (!w) throw Object.assign(new Error('No such workflow'), { code: 404 });
  return Promise.all(wfFolders(w).map(async (root) => {
    const c = findCache[root];
    if (c && Date.now() - c.t < FIND_TTL) return { root, files: c.files };
    let files;
    try { files = (await git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])).split('\0').filter(Boolean).slice(0, FIND_MAX); }
    catch { try { files = walkFiles(root); } catch { files = []; } }
    findCache[root] = { t: Date.now(), files };
    return { root, files };
  }));
}
// One file from the Files block, for the floating panel: images as they are, Markdown rendered as Docs are, other text as source
// with line numbers; binary or very large files get a note instead. root must be the repo or a workflow's folder.
// Source is highlighted in the page by highlight.js (its common bundle, from a CDN, pinned), allowed by the CSP only for that file and
// the one inline call (by its hash); files over 512 KB, or of a kind it doesn't know, stay plain.
const HLJS = 'https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.12.0/highlight.min.js';
const HLJS_SRI = 'sha384-wjfDDhOPPdjtva8vWBhWeVprSpmxisEu5aYT3q1JyACqXpdKpo3PWZTMVq24MBix';
const HL_RUN = 'hljs.highlightAll()', HL_RUN_HASH = `sha256-${crypto.createHash('sha256').update(HL_RUN).digest('base64')}`;
const FX_LANGS = { javascript: 'js mjs cjs jsx', typescript: 'ts mts cts tsx', json: 'json jsonc jsonl', yaml: 'yml yaml', xml: 'html htm xml svg vue', css: 'css', scss: 'scss', less: 'less',
  bash: 'sh bash zsh', python: 'py', go: 'go', rust: 'rs', ruby: 'rb', java: 'java', kotlin: 'kt kts', swift: 'swift', c: 'c h', cpp: 'cpp cc hpp', csharp: 'cs',
  php: 'php', lua: 'lua', sql: 'sql', ini: 'ini toml conf cfg', diff: 'diff patch', graphql: 'graphql gql', perl: 'pl', r: 'r' };
const FX_LANG = Object.fromEntries(Object.entries(FX_LANGS).flatMap(([l, es]) => es.split(' ').map((e) => [e, l])));
const fxLang = (name, ext) => FX_LANG[ext] || (/^\.(zshrc|bashrc|zprofile|profile)$/.test(name) ? 'bash' : /^\.(npmrc|editorconfig|env.*)$/.test(name) ? 'ini' : name === 'Makefile' ? 'makefile' : '');
// A source file's outline, as a tree like an IDE's Structure view: universal-ctags gives each symbol its kind, parent and
// signature for most languages; YAML is read by indentation (ctags only sees anchors there). Without universal-ctags (brew install
// universal-ctags; apt, winget or choco elsewhere) it falls back to plain patterns, flat. Each entry links to its line number (#L12); folding is <details>: no script.
// The first ctags on PATH (then Homebrew's folders, which a GUI-started server may lack) that is universal-ctags; macOS's own isn't.
const CTAGS = [...(process.env.PATH || '').split(path.delimiter), '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean)
  .map((d) => path.join(d, process.platform === 'win32' ? 'ctags.exe' : 'ctags'))
  .find((f) => { try { return /Universal Ctags/.test(execFileSync(f, ['--version'], { encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { return false; } });
const FX_SYM = [
  /^(\s*)(?:(?:export|default|public|private|protected|internal|static|final|abstract|sealed|data|open|async|pub(?:\([^)]*\))?)\s+)*(?:function\*?|class|interface|enum|struct|trait|impl|def|fn|func|type|mod|object|record)\s+(?:\([^)]*\)\s*)?([\w$]+)/,
  /^(\s*)(?:export\s+)?(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>)/,
  /^(\s*)(?:function\s+)?([\w-]+)\s*\(\)\s*\{/,
];
function ctagsTree(file) {
  const out = execFileSync(CTAGS, ['--output-format=json', '--fields=+nKSZl', '--sort=no', '-o', '-', file], { encoding: 'utf8', timeout: 3000, maxBuffer: 32 << 20 });
  const top = [], by = new Map(), all = [];
  for (const l of out.split('\n')) {
    if (!l) continue;
    const t = JSON.parse(l);
    if (t._type !== 'tag' || /^(heredoc|namespace)$/.test(t.kind) || /<lambda>/.test(t.name + (t.scope || ''))) continue;
    const n = { name: /^anonymous(Object|Function|Class)\w+$/.test(t.name) ? '{…}' : t.name, kind: t.kind, sh: t.language === 'Sh', sig: (t.signature || '') + (t.typeref ? ': ' + t.typeref.replace(/^typename:/, '') : ''), line: t.line, kids: [] };
    by.set(t.scope ? `${t.scope}.${t.name}` : t.name, n); all.push([t.scope, n]);
  }
  for (const [sc, n] of all) (sc && by.get(sc) || { kids: top }).kids.push(n); // in a second pass: a child can come before its parent
  return top;
}
function yamlTree(lines) {
  const top = [], st = [{ ind: -1, kids: top }];
  lines.forEach((l, i) => {
    const m = /^(\s*)(- +)?(?:([\w.$/-]+|"[^"]*"|'[^']*')\s*:(?=\s|$)\s*(.*)|(\S.*))$/.exec(l);
    if (!m || /^\s*#/.test(l) || (!m[3] && !m[2])) return;
    const ind = m[1].length + (m[2] ? m[2].length : 0);
    while (st[st.length - 1].ind >= ind) st.pop();
    const v = (m[3] ? m[4] : m[5]).replace(/\s+#.*$/, ''), n = { name: m[3] ? m[3].replace(/^["']|["']$/g, '') : v, kind: 'key', sig: m[3] && v && !/^[|>&*]/.test(v) ? ' ' + v : '', line: i + 1, kids: [] };
    st[st.length - 1].kids.push(n); st.push({ ind, kids: n.kids });
  });
  return top;
}
// Expand all and Collapse all: the one script on the page besides highlighting, allowed by its hash.
const OUT_RUN = "document.addEventListener('click',(e)=>{const b=e.target.closest('[data-all]');if(b)document.querySelectorAll('nav details').forEach((d)=>{d.open=!!b.dataset.all})})";
const OUT_RUN_HASH = `sha256-${crypto.createHash('sha256').update(OUT_RUN).digest('base64')}`;
const KIND = [['f', 'f', /^(function|method|member|subroutine|func|constructor|macro)$/], ['c', 'c', /^(class|struct|object|enum|record|union)$/], ['I', 'i', /^(interface|trait|protocol|typedef|type|alias)$/],
  ['v', 'v', /^(variable|constant|field|local|const|var|enumerator)$/], ['p', 'p', /^(property|key|signal|getter|setter)$/], ['m', 'm', /^(package|module|namespace|section|chapter|subsection)$/]];
function outlineHTML(nodes) {
  let count = 0;
  const row = (n) => {
    const [ch, c] = n.kind === 'key' ? (n.kids.length ? ['<>', 'm'] : ['p', 'p']) : n.sh && n.kind === 'function' ? ['λ', 'f'] : (KIND.find((k) => k[2].test(n.kind)) || [n.kind[0], 'm']);
    return `<a href="#L${n.line}" title="${escH(n.kind)}, line ${n.line}"><i class="k${c}">${escH(ch)}</i><span>${escH(n.name)}</span><em>${escH(n.sig)}</em></a>`;
  };
  const tree = (l) => l.map((n) => ++count > 3000 ? '' : n.kids.length ? `<details open><summary>${row(n)}</summary>${tree(n.kids)}</details>` : `<div class="leaf">${row(n)}</div>`).join('');
  const html = tree(nodes);
  return count > 1 ? `<input type="checkbox" id="sx" class="sx" aria-label="Fold or unfold the structure"><nav aria-label="Structure"><div class="nhd"><label for="sx" class="nh" title="Fold or unfold the structure"><b>Structure</b><span aria-hidden="true">»</span></label><button data-all="1" title="Expand all" aria-label="Expand all"><svg viewBox="0 0 24 24"><path d="M7 6l5 5 5-5M7 13l5 5 5-5"/></svg></button><button data-all="" title="Collapse all" aria-label="Collapse all"><svg viewBox="0 0 24 24"><path d="M7 11l5-5 5 5M7 18l5-5 5 5"/></svg></button></div>${html}</nav>` : '';
}
function fxOutline(file, ext, lines) {
  try {
    if (/^ya?ml$/.test(ext)) return outlineHTML(yamlTree(lines));
    if (CTAGS) return outlineHTML(ctagsTree(file));
  } catch { /* the plain patterns below */ }
  const o = [];
  lines.forEach((l, i) => { for (const re of FX_SYM) { const m = re.exec(l); if (m) { o.push({ name: m[2], kind: 'function', sig: '', line: i + 1, kids: [] }); break; } } });
  return outlineHTML(o);
}
const FX_IMG = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', ico: 'image/x-icon', bmp: 'image/bmp' };
function fileView(res, root, rel) {
  if (!roots().includes(root)) throw Object.assign(new Error('Not a folder of a workflow'), { code: 404 });
  const f = path.resolve(root, rel || '');
  if (!f.startsWith(root + path.sep)) throw new Error('Outside the folder');
  const st = fs.statSync(f), name = path.basename(f), ext = path.extname(f).slice(1).toLowerCase();
  const head = { 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src * data:" };
  if (FX_IMG[ext]) { res.writeHead(200, { ...head, 'content-type': FX_IMG[ext] }); return fs.createReadStream(f).pipe(res); }
  const page = (body) => { res.writeHead(200, { ...head, 'content-type': 'text/html; charset=utf-8' }); res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escH(name)}</title><style>${FX_CSS}</style></head><body>${body}</body></html>`); };
  if (!st.isFile()) return page('<p>Not a file.</p>');
  if (st.size > 2 << 20) return page(`<p>${escH(name)} is ${(st.size / 1048576).toFixed(1)} MB, too large to show here.</p>`);
  const buf = fs.readFileSync(f);
  if (buf.subarray(0, 8000).includes(0)) return page(`<p>${escH(name)} is a binary file.</p>`);
  if (ext === 'md') { res.writeHead(200, { ...head, 'content-type': 'text/html; charset=utf-8' }); return res.end(docPage({ file: f, title: name })); }
  const text = buf.toString('utf8').replace(/\n$/, ''), lines = text.split('\n'), lang = st.size <= 512 << 10 && fxLang(name, ext), nav = fxOutline(f, ext, lines);
  const src = [lang && `${HLJS} '${HL_RUN_HASH}'`, nav && `'${OUT_RUN_HASH}'`].filter(Boolean).join(' ');
  if (src) head['content-security-policy'] = `default-src 'none'; style-src 'unsafe-inline'; script-src ${src}`;
  page(`<div class="fxo"><div class="code"><div class="src"><pre class="ln" aria-hidden="true">${lines.map((_, i) => `<span id="L${i + 1}">${i + 1}</span>`).join('\n')}</pre><pre><code${lang ? ` class="language-${lang}"` : ''}>${escH(text)}</code></pre></div></div>${nav}</div>${lang ? `<script src="${HLJS}" integrity="${HLJS_SRI}" crossorigin="anonymous"></script><script>${HL_RUN}</script>` : ''}${nav ? `<script>${OUT_RUN}</script>` : ''}`);
}
function pollFiles() {
  const by = writers(), v = scanVisuals(by), d = scanDocs(by), r = scanRepos(), ch = scanChanges();
  if (JSON.stringify(r) !== JSON.stringify(repos)) emit({ t: 'repos', repos: (repos = r) });
  if (JSON.stringify(ch) !== JSON.stringify(changes)) emit({ t: 'changes', changes: (changes = ch) });
  if (JSON.stringify(v) !== JSON.stringify(visuals)) emit({ t: 'visuals', visuals: (visuals = v) });
  if (JSON.stringify(d) !== JSON.stringify(docs)) emit({ t: 'docs', docs: (docs = d) });
  tplRefresh();
}
// Content fragments are wrapped in the companion's own frame (its theme and classes), as its server does; full documents are served as they are.
function frameTemplate() {
  const base = path.join(os.homedir(), '.claude', 'plugins', 'cache', 'claude-plugins-official', 'superpowers');
  let vers = []; try { vers = fs.readdirSync(base).sort((a, b) => b.localeCompare(a, undefined, { numeric: true })); } catch {}
  for (const v of vers) { try { return fs.readFileSync(path.join(base, v, 'skills', 'brainstorming', 'scripts', 'frame-template.html'), 'utf8').replace('<div class="status">Connecting…</div>', ''); } catch {} }
  return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="font-family:system-ui,sans-serif;margin:24px"><!-- CONTENT --></body></html>';
}
function visualPage(v) {
  const raw = fs.readFileSync(v.file, 'utf8'), head = raw.trimStart().slice(0, 9).toLowerCase();
  return head.startsWith('<!doctype') || head.startsWith('<html') ? raw : frameTemplate().replace('<!-- CONTENT -->', () => raw);
}

// ---------- visual templates ----------
let templates = [];
function scanTemplates() {
  const out = [], ls = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
  const dirs = [[TPL_GLOBAL, null], ...ls(TPL_WF).map((wf) => [path.join(TPL_WF, wf), wf])];
  for (const [dir, wf] of dirs) for (const f of ls(dir)) {
    if (!f.endsWith('.json')) continue;
    const file = path.join(dir, f.replace(/\.json$/, '.html'));
    try {
      const m = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      out.push({ id: fileId(file), name: m.name, desc: m.desc || '', wf, file, from: m.from || null, created: m.created || 0, t: fs.statSync(file).mtimeMs });
    } catch {}
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}
const tplDir = (wf) => (wf ? path.join(TPL_WF, wf) : TPL_GLOBAL);
const slug = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'template';
// Where a template named `name` goes in a scope; another one there with the same file name is refused.
function tplFile(name, wf, self) {
  const n = clip(String(name || '').trim(), 60);
  if (!n) throw new Error('Write a name first');
  if (wf && !workflows[wf]) throw new Error('No such workflow');
  const file = path.join(tplDir(wf), `${slug(n)}.html`);
  if (file !== self && fs.existsSync(file)) throw new Error(`There is already a template named "${n}" ${wf ? 'in this workflow' : 'for all workflows'}`);
  return { n, file };
}
const tplMeta = (file) => file.replace(/\.html$/, '.json');
function tplRefresh() { const t = scanTemplates(); if (JSON.stringify(t) !== JSON.stringify(templates)) emit({ t: 'templates', templates: (templates = t) }); }
function saveTemplate({ visual, name, desc, wf }) {
  const v = visuals.find((x) => x.id === visual);
  if (!v || !fs.existsSync(v.file)) throw new Error('That visual is gone');
  const { n, file } = tplFile(name, wf || null);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.copyFileSync(v.file, file);
  writeAtomic(tplMeta(file), { name: n, desc: clip(String(desc || '').trim(), 300), from: v.file, created: Date.now() });
  tplRefresh();
  return templates.find((x) => x.file === file);
}
// Rename it or move it to another scope; its id follows its file, so it changes too.
function editTemplate(t, { name, desc, wf }) {
  const { n, file } = tplFile(name, wf || null, t.file), meta = JSON.parse(fs.readFileSync(tplMeta(t.file), 'utf8'));
  if (file !== t.file) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.renameSync(t.file, file); fs.renameSync(tplMeta(t.file), tplMeta(file));
  }
  writeAtomic(tplMeta(file), { ...meta, name: n, desc: clip(String(desc || '').trim(), 300) });
  tplRefresh();
  return templates.find((x) => x.file === file);
}
// Deleted templates go to trash/templates/, like deleted workflows.
function deleteTemplate(t) {
  const dir = path.join(TRASH, 'templates', `${path.basename(t.file, '.html')}-${Date.now()}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.renameSync(t.file, path.join(dir, path.basename(t.file))); fs.renameSync(tplMeta(t.file), path.join(dir, path.basename(tplMeta(t.file))));
  tplRefresh();
  return { trash: dir };
}
// Templates attached to a message go in as plain text ahead of it, so any agent can use them: no tool, skill or file access needed.
// The chat shows only what you typed, with the templates' names.
function useTemplates(ids, wf) {
  const ts = (Array.isArray(ids) ? ids : []).map((id) => {
    const t = templates.find((x) => x.id === id && (!x.wf || x.wf === wf));
    if (!t || !fs.existsSync(t.file)) throw new Error('An attached template is gone; remove it and pick it again');
    return t;
  });
  const text = ts.map((t) => `[Visual template "${t.name}"${t.desc ? ` (for: ${t.desc})` : ''}: build every page you show with the visual companion in this reply from this template. Keep its look, layout and components (styles, structure, class names); replace its content with what you are showing. Its HTML:]\n\`\`\`html\n${fs.readFileSync(t.file, 'utf8').trim()}\n\`\`\`\n\n`).join('');
  return { text, tpls: ts.map((t) => ({ id: t.id, name: t.name })) };
}

// Docs are rendered here by a small Markdown subset (headings, paragraphs, lists, tables, code, links, bold/italic, quotes),
// so the server keeps zero dependencies. Every bit of the source is escaped first: raw HTML in a doc shows as text.
const escH = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function mdInline(s) {
  const keep = [], put = (h) => `\0${keep.push(h) - 1}\0`, back = (h) => h.replace(/\0(\d+)\0/g, (_, k) => back(keep[k])); // finished HTML is set aside so later passes leave it alone
  const em = (h) => h.replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '<strong>$2</strong>').replace(/(^|[^\w*])([*_])(?=\S)([\s\S]*?\S)\2(?![\w*])/g, '$1<em>$3</em>');
  const h = escH(s.replace(/\0/g, '').replace(/(`+)([\s\S]+?)\1/g, (_, q, c) => put(`<code>${escH(c.trim())}</code>`)))
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^)]*&quot;)?\)/g, (m, t, u) => /^[a-z][\w+.-]*:/i.test(u) && !/^(https?|mailto):/i.test(u) ? t : put(`<a href="${u}">${em(t)}</a>`));
  return back(em(h).replace(/ {2,}\n/g, '<br>\n'));
}
const LI = /^( *)([-*+]|\d+[.)]) +(.*)$/, FENCE = /^ *(`{3,}|~{3,})/, HR = /^ *([-*_])( *\1){2,} *$/, TSEP = /^ *\|?( *:?-+:? *\|)+( *:?-+:? *)?\|? *$/;
const cells = (l) => l.trim().replace(/^\|/, '').replace(/(^|[^\\])\|$/, '$1').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
const isBlock = (l) => /^ *#{1,6} /.test(l) || FENCE.test(l) || HR.test(l) || /^ *>/.test(l) || LI.test(l);
function mdHTML(src) {
  const L = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), out = [];
  for (let i = 0; i < L.length;) {
    const l = L[i]; let m;
    if (!l.trim()) i++;
    else if ((m = l.match(FENCE))) {
      const b = []; for (i++; i < L.length && !L[i].trim().startsWith(m[1]); i++) b.push(L[i]);
      i++; out.push(`<pre><code>${escH(b.join('\n'))}</code></pre>`);
    } else if ((m = l.match(/^ *(#{1,6}) +(.*?)(?: +#+)? *$/))) { out.push(`<h${m[1].length}>${mdInline(m[2])}</h${m[1].length}>`); i++; }
    else if (HR.test(l)) { out.push('<hr>'); i++; }
    else if (/^ *>/.test(l)) {
      const b = []; for (; i < L.length && L[i].trim() && /^ *>/.test(L[i]); i++) b.push(L[i].replace(/^ *> ?/, ''));
      out.push(`<blockquote>${mdHTML(b.join('\n'))}</blockquote>`);
    } else if ((m = l.match(LI))) {
      // An item is its marker line plus the lines indented under it (dedented, and rendered as blocks when there is more than one).
      const ind = m[1].length, ol = /\d/.test(m[2]), items = [];
      for (; i < L.length; i++) {
        const x = L[i], n = x.match(LI), next = L[i + 1] || '', same = (y) => y && y[1].length === ind && /\d/.test(y[2]) === ol;
        if (same(n)) items.push({ w: ind + n[2].length + 1, b: [n[3]] });
        else if (x.trim() && /^ */.exec(x)[0].length > ind) items[items.length - 1].b.push(x.replace(new RegExp(`^ {0,${items[items.length - 1].w}}`), ''));
        else if (!x.trim() && next.trim() && /^ */.exec(next)[0].length >= ind && (/^ */.exec(next)[0].length > ind || same(next.match(LI)))) items[items.length - 1].b.push('');
        else break;
      }
      const t = ol ? 'ol' : 'ul', start = ol && parseInt(m[2], 10) !== 1 ? ` start="${parseInt(m[2], 10)}"` : '';
      out.push(`<${t}${start}>${items.map((it) => `<li>${it.b.length === 1 ? mdInline(it.b[0]) : mdHTML(it.b.join('\n'))}</li>`).join('')}</${t}>`);
    } else if (l.includes('|') && TSEP.test(L[i + 1] || '')) {
      const al = cells(L[i + 1]).map((c) => (c.endsWith(':') ? (c.startsWith(':') ? 'center' : 'right') : '')), td = (tag, c, k) => `<${tag}${al[k] ? ` style="text-align:${al[k]}"` : ''}>${mdInline(c)}</${tag}>`;
      const head = cells(l).map((c, k) => td('th', c, k)).join(''), rows = [];
      for (i += 2; i < L.length && L[i].trim() && L[i].includes('|'); i++) rows.push(`<tr>${cells(L[i]).map((c, k) => td('td', c, k)).join('')}</tr>`);
      out.push(`<table><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`);
    } else {
      const b = []; for (; i < L.length && L[i].trim() && !(b.length && isBlock(L[i])); i++) b.push(L[i].replace(/^ +/, ''));
      out.push(`<p>${mdInline(b.join('\n'))}</p>`);
    }
  }
  return out.join('\n');
}
// A full page with its own light and dark palette; the CSP allows no script at all.
const DOC_VARS = `:root{color-scheme:light dark;--bg:#FFFFFF;--surface-2:#F4F6F7;--line:#D3DADE;--fg:#16212A;--muted:#55636E;--accent:#0B6A88}
@media (prefers-color-scheme: dark){:root{--bg:#151D23;--surface-2:#1C252C;--line:#2A3740;--fg:#E2E9ED;--muted:#98A8B3;--accent:#4DB2D3}}`;
const DOC_CSS = `${DOC_VARS}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.6 "IBM Plex Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
body > .toc{display:grid;grid-template-columns:minmax(0,816px) 220px;justify-content:center}.toc > main{margin:0;max-width:none}
main{max-width:760px;margin:0 auto;padding:24px 28px 48px;min-width:0}
nav{position:sticky;top:0;align-self:start;max-height:100vh;overflow:auto;box-sizing:border-box;padding:28px 16px 24px 0;font-size:13px;line-height:1.4}
nav b{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin-bottom:8px}
nav a{display:block;padding:3px 0 3px 10px;border-left:2px solid var(--line);color:var(--muted);text-decoration:none}nav a:hover{color:var(--accent);border-left-color:var(--accent)}nav a.h3{padding-left:22px}
@media (max-width:700px){body > .toc{display:block}nav{display:none}}
h1,h2,h3,h4,h5,h6{line-height:1.25;margin:1.6em 0 .5em}h1{font-size:1.8em;margin-top:0}h2{font-size:1.35em;padding-bottom:.25em;border-bottom:1px solid var(--line)}h3{font-size:1.1em}h4,h5,h6{font-size:1em}
p,ul,ol,pre,table,blockquote{margin:0 0 1em}ul,ol{padding-left:1.6em}li > p{margin:0 0 .4em}li > ul,li > ol{margin:.2em 0}
a{color:var(--accent)}hr{border:0;border-top:1px solid var(--line);margin:1.6em 0}
code{font:.88em ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--surface-2);border:1px solid var(--line);border-radius:4px;padding:.05em .3em}
pre{background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:12px 14px;overflow:auto}pre code{background:none;border:0;padding:0;font-size:.85em}
blockquote{margin-left:0;padding:0 1em;border-left:3px solid var(--line);color:var(--muted)}
table{border-collapse:collapse;display:block;overflow:auto}th,td{border:1px solid var(--line);padding:6px 10px;text-align:left;vertical-align:top}th{background:var(--surface-2)}`;
// A file's source in the Files block's view (fileView).
const FX_CSS = `${DOC_VARS}
body{margin:0;background:var(--bg);color:var(--fg);font:13px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
:root{--k:#6650C7;--s:#2C7A4B;--n:#9A6212;--c:#85939D;--f:#0B6A88;--a:#B0407A;--t:#2F6FC4;--d:#B83A33}
@media (prefers-color-scheme: dark){:root{--k:#A594F2;--s:#5CC085;--n:#E3AB4E;--c:#6C7C87;--f:#4DB2D3;--a:#E77FB3;--t:#5E9EEA;--d:#EC766D}}
.src{display:flex;min-width:max-content;padding:10px 0}
.ln{position:sticky;left:0;margin:0;padding:0 1.2em 0 1em;min-width:4.5em;box-sizing:border-box;text-align:right;background:var(--bg);color:var(--c);user-select:none}
pre{margin:0;padding-right:16px;tab-size:4}code{font:inherit}
.hljs-keyword,.hljs-selector-tag,.hljs-literal,.hljs-doctag{color:var(--k)} .hljs-string,.hljs-regexp,.hljs-addition{color:var(--s)}
.hljs-number,.hljs-symbol,.hljs-bullet{color:var(--n)} .hljs-comment,.hljs-quote{color:var(--c);font-style:italic}
.hljs-title,.hljs-section,.hljs-name,.hljs-selector-id{color:var(--f)} .hljs-attr,.hljs-attribute,.hljs-property,.hljs-variable,.hljs-template-variable,.hljs-selector-class,.hljs-params{color:var(--a)}
.hljs-type,.hljs-built_in,.hljs-title.class_,.hljs-link{color:var(--t)} .hljs-meta,.hljs-punctuation{color:var(--muted)} .hljs-deletion{color:var(--d)}
.hljs-emphasis{font-style:italic} .hljs-strong{font-weight:700}
p{margin:24px;color:var(--muted);font-family:"IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}
.fxo{display:flex;height:100vh}.code{flex:1;min-width:0;overflow:auto}.ln :target{color:var(--accent);font-weight:700}
nav{flex:0 0 260px;overflow:auto;box-sizing:border-box;padding:12px 12px 24px;border-left:1px solid var(--line);font:12px/1.4 "IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}
nav b{font-size:11px;text-transform:uppercase;letter-spacing:.04em}
.nhd{display:flex;align-items:center;gap:2px;margin-bottom:8px}.nhd .nh{flex:1;margin:0}
.nhd button{display:grid;place-items:center;width:20px;height:20px;padding:0;border:0;border-radius:4px;background:none;color:var(--muted);cursor:pointer}.nhd button:hover{background:var(--surface-2);color:var(--accent)}
.nhd svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.nhd button:focus-visible{outline:2px solid var(--accent)}
.nh{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;color:var(--muted);cursor:pointer;user-select:none}.nh:hover{color:var(--accent)}.nh span{font-size:14px;line-height:1}
.sx{position:absolute;opacity:0;pointer-events:none}.sx:focus-visible + nav .nh{outline:2px solid var(--accent);outline-offset:2px}
/* folded to a strip: when checked, or when narrow, where it starts folded and opens over the code */
@media (min-width:601px){.sx:checked + nav{flex-basis:28px;padding:10px 0;overflow:hidden}.sx:checked + nav > :not(.nhd),.sx:checked + nav .nhd button{display:none}.sx:checked + nav .nhd{display:block;margin:0}
.sx:checked + nav .nh{writing-mode:vertical-rl;justify-content:flex-start;gap:10px;margin:0 auto}.sx:checked + nav .nh span{order:-1;writing-mode:horizontal-tb;transform:rotate(180deg)}}
@media (max-width:600px){.sx:not(:checked) + nav{flex-basis:28px;padding:10px 0;overflow:hidden}.sx:not(:checked) + nav > :not(.nhd),.sx:not(:checked) + nav .nhd button{display:none}.sx:not(:checked) + nav .nhd{display:block;margin:0}
.sx:not(:checked) + nav .nh{writing-mode:vertical-rl;justify-content:flex-start;gap:10px;margin:0 auto}.sx:not(:checked) + nav .nh span{order:-1;writing-mode:horizontal-tb;transform:rotate(180deg)}
.fxo{position:relative}.sx:checked + nav{position:absolute;top:0;right:0;bottom:0;width:min(260px,85vw);background:var(--bg);box-shadow:-4px 0 12px rgba(0,0,0,.18)}}
nav a{display:flex;align-items:center;gap:6px;padding:2px 4px;border-radius:4px;color:var(--fg);text-decoration:none;white-space:nowrap}nav a:hover{background:var(--surface-2)}
nav a span{overflow:hidden;text-overflow:ellipsis}nav a em{font-style:normal;color:var(--muted);overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
nav i{flex:none;display:inline-grid;place-items:center;width:15px;height:15px;border-radius:50%;border:1.5px solid;font:700 9px/1 ui-monospace,Menlo,monospace;font-style:normal;box-sizing:border-box}
nav .kf{color:var(--d)}nav .kc{color:var(--t)}nav .ki{color:var(--s)}nav .kv{color:var(--n)}nav .kp{color:var(--k)}nav .km{color:var(--muted);border-radius:3px}
nav details > :not(summary){margin-left:14px}nav .leaf{padding-left:14px}nav summary{display:flex;align-items:center;cursor:pointer}nav summary::marker{content:''}
nav summary::before{content:'›';flex:none;width:14px;color:var(--muted);font-size:14px;line-height:1;transition:transform .1s;text-align:center}nav details[open] > summary::before{transform:rotate(90deg)}
nav summary a{flex:1;min-width:0}
`;
// ---------- editor ----------
function setEditor(cmd) {
  editor = String(cmd || '').trim() || 'neovide {file}';
  let o = {}; try { o = JSON.parse(fs.readFileSync(SETTINGS, 'utf8')); } catch {}
  fs.mkdirSync(HOME, { recursive: true }); fs.writeFileSync(SETTINGS, JSON.stringify({ ...o, editor }, null, 2));
  emit({ t: 'editor', editor });
}
// Words of a command line: quotes group, no shell. The program is looked up on PATH and then Homebrew's folders (a GUI-started server may lack them).
const words = (c) => [...c.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
function openInEditor(file) {
  const f = path.resolve(String(file || '')), ok = [...roots(), ...repos.map((r) => r.top)].some((d) => { let r = d; try { r = fs.realpathSync(d); } catch {} return f.startsWith(d + path.sep) || f.startsWith(r + path.sep); });
  if (!ok) throw Object.assign(new Error('Not a file in a workflow folder or repository'), { code: 404 });
  let [bin, ...args] = words(editor);
  args = args.some((a) => a.includes('{file}')) ? args.map((a) => a.split('{file}').join(f)) : [...args, f];
  if (!bin.includes('/')) bin = [...(process.env.PATH || '').split(path.delimiter), '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean).map((d) => path.join(d, bin)).find((x) => { try { fs.accessSync(x, fs.constants.X_OK); return true; } catch { return false; } }) || bin;
  return new Promise((ok, no) => {
    const c = spawn(bin, args, { cwd: path.dirname(f), detached: true, stdio: 'ignore' });
    c.once('error', (e) => no(new Error(e.code === 'ENOENT' ? `${words(editor)[0]} not found; change the editor` : e.message)));
    c.once('spawn', () => { c.unref(); ok({ ok: true }); });
  });
}
// ---------- file diff ----------
// One changed file's diff, as VS Code, WebStorm and GitLab show it: side by side (old left, new right) or unified, with line numbers,
// the changed part of a changed line marked, and only the changes with 3 lines around them or the whole file. The diff is the
// working tree against HEAD; with nothing uncommitted, the last commit that touched the file; an untracked file is all added.
// Plain links switch the view (?view=unified, ?ctx=all): the CSP allows no script. Below 700px it is always unified.
const DIFF_CSS = `${DOC_VARS}
:root{--add:#E3F4E8;--addw:#B5E2C2;--del:#FBE6E4;--delw:#F2BDB8;--ok:#2C7A4B;--bad:#B83A33;--num:#85939D}
@media (prefers-color-scheme: dark){:root{--add:#16301F;--addw:#22543A;--del:#3A1D1C;--delw:#6B2C29;--ok:#5CC085;--bad:#EC766D;--num:#6C7C87}}
body{margin:0;background:var(--bg);color:var(--fg);font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
header{position:sticky;top:0;z-index:1;display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:8px 12px;background:var(--surface-2);border-bottom:1px solid var(--line);font:12px/1.4 "IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}
header b{font-family:ui-monospace,Menlo,monospace;font-size:12.5px}header .m{color:var(--muted)}header .sp{flex:1}.pa{color:var(--ok);font-weight:600}.pd{color:var(--bad);font-weight:600}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:6px;overflow:hidden}.seg a{padding:2px 8px;color:var(--muted);text-decoration:none}.seg a + a{border-left:1px solid var(--line)}
.seg a[aria-current]{background:var(--bg);color:var(--accent);font-weight:600}.seg a:hover{color:var(--accent)}
table{border-collapse:collapse;width:100%;table-layout:fixed}td{padding:0 8px;vertical-align:top;white-space:pre-wrap;word-break:break-all;tab-size:4}
col.w{width:3.5em}col.ws{width:1.2em}td.n{padding:0 6px;text-align:right;color:var(--num);user-select:none;white-space:nowrap;overflow:hidden}.split td.n + td.c + td.n{border-left:1px solid var(--line)}
td.s{padding:0 0 0 4px;color:var(--num);user-select:none}
.a{background:var(--add)}.d{background:var(--del)}.a ins{background:var(--addw);text-decoration:none;border-radius:2px}.d del{background:var(--delw);text-decoration:none;border-radius:2px}
.e{background:var(--surface-2)}tr.h td{background:var(--surface-2);color:var(--muted);padding:3px 8px}
p{margin:24px;color:var(--muted);font-family:"IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}
.uni{display:none}@media (max-width:700px){.split{display:none}.uni{display:table}}`;
// The changed part of a changed line: what is left between the common start and the common end of the old and new line.
function wordMark(o, n) {
  let a = 0, z = 0;
  while (a < o.length && a < n.length && o[a] === n[a]) a++;
  while (z < o.length - a && z < n.length - a && o[o.length - 1 - z] === n[n.length - 1 - z]) z++;
  const mark = (s, tag) => a + z >= s.length || (a === 0 && z === 0) ? escH(s) : `${escH(s.slice(0, a))}<${tag}>${escH(s.slice(a, s.length - z))}</${tag}>${escH(s.slice(s.length - z))}`;
  return [mark(o, 'del'), mark(n, 'ins')];
}
// Unified diff text -> hunks of rows { t: ' ' | '-' | '+', o, n, s }.
function parseDiff(text) {
  const hunks = []; let h = null, o = 0, n = 0;
  for (const l of text.split('\n')) {
    const m = l.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/);
    if (m) { hunks.push(h = { head: l, at: m[3].trim(), rows: [] }); o = +m[1]; n = +m[2]; continue; }
    if (!h || l.startsWith('\\')) continue;
    if (l[0] === ' ') h.rows.push({ t: ' ', o: o++, n: n++, s: l.slice(1) });
    else if (l[0] === '-') h.rows.push({ t: '-', o: o++, s: l.slice(1) });
    else if (l[0] === '+') h.rows.push({ t: '+', n: n++, s: l.slice(1) });
  }
  return hunks;
}
function diffTables(hunks) {
  const split = [], uni = [];
  for (const h of hunks) {
    const hd = `<tr class="h"><td colspan="4">${escH(h.head)}</td></tr>`;
    split.push(hd); uni.push(`<tr class="h"><td colspan="4">${escH(h.head)}</td></tr>`);
    for (let i = 0; i < h.rows.length;) {
      const r = h.rows[i];
      if (r.t === ' ') { split.push(`<tr><td class="n">${r.o}</td><td class="c">${escH(r.s)}</td><td class="n">${r.n}</td><td class="c">${escH(r.s)}</td></tr>`); uni.push(`<tr><td class="n">${r.o}</td><td class="n">${r.n}</td><td class="s"> </td><td>${escH(r.s)}</td></tr>`); i++; continue; }
      const dels = [], adds = [];
      while (i < h.rows.length && h.rows[i].t === '-') dels.push(h.rows[i++]);
      while (i < h.rows.length && h.rows[i].t === '+') adds.push(h.rows[i++]);
      const md = [], ma = [];
      for (let k = 0; k < Math.max(dels.length, adds.length); k++) {
        const d = dels[k], a = adds[k];
        [md[k], ma[k]] = d && a ? wordMark(d.s, a.s) : [d && escH(d.s), a && escH(a.s)];
        split.push(`<tr>${d ? `<td class="n d">${d.o}</td><td class="c d">${md[k]}</td>` : '<td class="n e"></td><td class="c e"></td>'}${a ? `<td class="n a">${a.n}</td><td class="c a">${ma[k]}</td>` : '<td class="n e"></td><td class="c e"></td>'}</tr>`);
      }
      dels.forEach((d, k) => uni.push(`<tr class="d"><td class="n">${d.o}</td><td class="n"></td><td class="s">−</td><td>${md[k]}</td></tr>`));
      adds.forEach((a, k) => uni.push(`<tr class="a"><td class="n"></td><td class="n">${a.n}</td><td class="s">+</td><td>${ma[k]}</td></tr>`));
    }
  }
  // Fixed layout takes the widths from the first row, a hunk header spanning them all; the colgroups set them.
  return { split: `<table class="split"><colgroup><col class="w"><col><col class="w"><col></colgroup>${split.join('')}</table>`, uni: (cls) => `<table class="${cls}"><colgroup><col class="w"><col class="w"><col class="ws"><col></colgroup>${uni.join('')}</table>` };
}
const chgTop = (id) => { const c = changes.find((x) => x.repo && x.repo.id === id), r = c ? c.repo : repos.find((x) => x.id === id); if (!r) throw Object.assign(new Error('Repo not found'), { code: 404 }); return r.top; };
async function fileDiff(res, id, rel, view, ctx) {
  const top = chgTop(id), f = path.resolve(top, rel || '');
  if (!f.startsWith(top + path.sep)) throw new Error('Outside the repository');
  const U = ctx === 'all' ? '-U100000' : '-U3', name = path.basename(f);
  let text = '', what = 'Uncommitted changes';
  const tracked = await git(top, ['ls-files', '--error-unmatch', '--', rel]).then(() => true, () => false);
  if (tracked) {
    text = await git(top, ['diff', U, 'HEAD', '--', rel]);
    if (!text.trim()) {
      const [h, ...sub] = (await git(top, ['log', '-1', '--format=%H%x09%s', '--', rel])).trim().split('\t');
      if (h) { text = await git(top, ['diff-tree', '--root', '-p', U, '-m', '--first-parent', '--no-commit-id', h, '--', rel]); what = `No uncommitted changes. Last commit ${h.slice(0, 7)}: ${sub.join('\t')}`; }
    }
  } else if (fs.existsSync(f)) {
    const buf = fs.readFileSync(f);
    if (!buf.subarray(0, 8000).includes(0) && buf.length <= 2 << 20) { const ls = buf.toString('utf8').replace(/\n$/, '').split('\n'); text = `@@ -0,0 +1,${ls.length} @@\n${ls.map((l) => '+' + l).join('\n')}`; }
    what = 'New file, not in git yet';
  }
  const hunks = parseDiff(text), rows = hunks.flatMap((h) => h.rows), plus = rows.filter((r) => r.t === '+').length, minus = rows.filter((r) => r.t === '-').length;
  const q = (o) => `?${new URLSearchParams({ repo: id, path: rel, view, ctx, ...o })}`, cur = (b) => b ? ' aria-current="true"' : '';
  const head = `<header><b title="${escH(f)}">${escH(rel)}</b><span class="m">${escH(what)}</span>${rows.length ? `<span class="pa">+${plus}</span><span class="pd">−${minus}</span>` : ''}<span class="sp"></span>
    <span class="seg"><a href="${q({ view: 'split' })}"${cur(view !== 'unified')}>Split</a><a href="${q({ view: 'unified' })}"${cur(view === 'unified')}>Unified</a></span>
    <span class="seg"><a href="${q({ ctx: '' })}"${cur(ctx !== 'all')}>Changes only</a><a href="${q({ ctx: 'all' })}"${cur(ctx === 'all')}>Whole file</a></span></header>`;
  let body;
  if (/^Binary files /m.test(text)) body = '<p>Binary file: no text diff.</p>';
  else if (!hunks.length) body = `<p>${tracked || fs.existsSync(f) ? 'No changes to show.' : 'The file is gone and was never committed.'}</p>`;
  else { const t = diffTables(hunks); body = view === 'unified' ? t.uni('') : t.split + t.uni('uni'); }
  res.writeHead(200, { 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'", 'content-type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escH(name)} · diff</title><style>${DIFF_CSS}</style></head><body>${head}${body}</body></html>`);
}
// The h2 and h3 headings get ids and a contents list on the right (plain links: no script). Hidden when narrow.
function docPage(d) {
  const toc = [], used = new Set();
  const body = mdHTML(fs.readFileSync(d.file, 'utf8')).replace(/<h([23])>(.*?)<\/h\1>/g, (m, n, h) => {
    const text = h.replace(/<[^>]*>/g, ''), base = text.replace(/&[^;]+;/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'section';
    let id = base; for (let k = 2; used.has(id); k++) id = `${base}-${k}`;
    used.add(id); toc.push(`<a class="h${n}" href="#${id}">${text}</a>`);
    return `<h${n} id="${id}">${h}</h${n}>`;
  });
  const nav = toc.length > 1 ? `<nav aria-label="Contents"><b>Contents</b>${toc.join('')}</nav>` : '';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escH(d.title)}</title><style>${DOC_CSS}</style></head><body><div${nav ? ' class="toc"' : ''}><main>${body}</main>${nav}</div></body></html>`;
}

// ---------- tasks ----------
// The Tasks block: each workflow folder's .vscode/tasks.json, in VS Code's format (JSON with comments and trailing commas), so the same
// file works in VS Code. Shell, process and npm tasks run here, in that folder; dependsOn runs first (dependsOrder "sequence" one at a
// time, else together); a background dependency is started, not waited for. ${workspaceFolder}, ${workspaceFolderBasename},
// ${userHome}, ${pathSeparator} and ${env:NAME} are filled in; a task using any other variable (${file}, ${input:…}) can't run here.
// The platform's block (osx, linux, windows) overrides the task's fields. One run per task is kept, its output capped at TASK_OUT.
const TASK_OUT = 200000, PLAT = { darwin: 'osx', win32: 'windows' }[process.platform] || 'linux';
const runs = {}; // `${root}\n${label}` -> { id, root, label, status: running | done | failed | stopped, code, t0, t1, out }, child kept off the wire
const runPub = ({ child, ...r }) => r;
function jsonc(s) {
  let o = '', i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '"') { const j = s.slice(i).match(/^"(?:[^"\\]|\\.)*"/); const q = j ? j[0] : s.slice(i); o += q; i += q.length; }
    else if (s.startsWith('//', i)) { while (i < s.length && s[i] !== '\n') i++; }
    else if (s.startsWith('/*', i)) { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 2; }
    else { o += c; i++; }
  }
  return JSON.parse(o.replace(/,(\s*[}\]])/g, '$1'));
}
function taskVars(v, root) {
  return String(v).replace(/\$\{(workspaceFolder|workspaceRoot|workspaceFolderBasename|userHome|pathSeparator|env:([^}]+))\}/g, (m, k, env) =>
    env ? process.env[env] || '' : k === 'workspaceFolderBasename' ? path.basename(root) : k === 'userHome' ? os.homedir() : k === 'pathSeparator' ? path.sep : root);
}
const taskLabel = (t) => String(t.label || (t.type === 'npm' ? `npm: ${t.script}` : t.command || '')).trim();
const argOf = (a) => (a && typeof a === 'object' ? a.value : a);
const shq = (a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`);
// One folder's tasks, as the page shows them: what runs (cmd), where (cwd), or why it can't run here (why).
function readTasks(root) {
  const f = path.join(root, '.vscode', 'tasks.json');
  if (!fs.existsSync(f)) return null;
  let j;
  try { j = jsonc(fs.readFileSync(f, 'utf8')); } catch (e) { return { root, err: `.vscode/tasks.json: ${e.message}`, tasks: [] }; }
  const g = { ...j, ...(j[PLAT] || {}) };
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
    const unknown = `${cmd} ${cwd}`.match(/\$\{[^}]*\}/);
    if (unknown) why = `Uses ${unknown[0]}, which only VS Code can fill in`;
    return { i, raw: t0, plat: !!t0[PLAT], label, type, cmd, cwd, env: t.options.env, deps, seq: t.dependsOrder === 'sequence', bg: !!t.isBackground, group: group || '', def: !!(t.group && t.group.isDefault), detail: t.detail || '', hide: !!t.hide, why };
  }).filter((t) => t.label && !t.hide);
  return { root, tasks };
}
// Saves an edit from the Tasks block: put (b.i null: a new task at the end), del or move (to b.to) one task, found by its index and
// checked by its label, so an edit made elsewhere in the meantime isn't overwritten. Only the "tasks" array's text is rewritten:
// comments elsewhere in the file stay, comments inside the array go. A folder without the file gets one.
function saveTasks(wf, root, b) {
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
// Where the top-level "tasks" array is in the file's text: [start, end), skipping strings and comments.
function tasksSpan(s) {
  let depth = 0, key = false, start = -1;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '"') { const m = s.slice(i).match(/^"(?:[^"\\]|\\.)*"/); if (!m) return null; if (depth === 1 && m[0] === '"tasks"') key = true; i += m[0].length - 1; }
    else if (s.startsWith('//', i)) { const e = s.indexOf('\n', i); i = e < 0 ? s.length : e; }
    else if (s.startsWith('/*', i)) { const e = s.indexOf('*/', i + 2); i = e < 0 ? s.length : e + 1; }
    else if (c === '[' || c === '{') { if (key && c === '[' && depth === 1) start = i; key = false; depth++; }
    else if (c === ']' || c === '}') { depth--; if (start >= 0 && depth === 1) return [start, i + 1]; }
    else if (c === ',') key = false;
  }
  return null;
}
function wfRoots(wf) {
  const w = workflows[wf];
  if (!w) throw Object.assign(new Error('No such workflow'), { code: 404 });
  return wfFolders(w);
}
const listTasks = (wf) => wfRoots(wf).map(readTasks).filter(Boolean);
// Runs a task by label (its dependencies first); resolves with whether it succeeded. A running task isn't started twice.
function findTask(wf, root, label) {
  if (!wfRoots(wf).includes(root)) throw Object.assign(new Error('Not a folder of this workflow'), { code: 404 });
  const t = ((readTasks(root) || {}).tasks || []).find((x) => x.label === label);
  if (!t) throw Object.assign(new Error(`No task "${label}" in ${path.basename(root)}`), { code: 404 });
  if (t.why) throw new Error(t.why);
  return t;
}
async function runTask(wf, root, label, seen = new Set()) {
  const t = findTask(wf, root, label);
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
    const go = (d) => runTask(wf, root, d, new Set(seen));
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
function stopTask(id) {
  const r = runs[id];
  if (!r || r.status !== 'running') return;
  r.status = 'stopped'; emit({ t: 'run', run: runPub(r) });
  if (r.child) try { process.kill(-r.child.pid, 'SIGTERM'); } catch { r.child.kill('SIGTERM'); }
}
const stopTasks = () => Object.keys(runs).forEach(stopTask);

// ---------- http ----------
function body(req) {
  return new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => (s += c));
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve({}); } });
  });
}
// The page's modules and stylesheets: web/js/** and web/css/**, never cached so a restart never mixes old and new files.
const STATIC_TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
function serveStatic(pathname, res) {
  let rel; try { rel = decodeURIComponent(pathname); } catch { rel = ''; }
  const file = path.join(WEB, rel), type = STATIC_TYPES[path.extname(file)];
  const inside = file.startsWith(path.join(WEB, rel.split('/')[1]) + path.sep);
  if (!type || !inside || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' });
  fs.createReadStream(file).on('error', () => res.end()).pipe(res);
}
const json = (res, code, v) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(v)); };
const owned = () => Object.values(agents).filter((a) => a.kind !== 'builtin');

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const mi = url.pathname.match(/^\/images\/([0-9a-f]{32}\.(?:png|jpg|gif|webp))$/);
  const m = url.pathname.match(/^\/api\/agents\/([^/]+)\/(send|sub|connect|stop|interrupt|rename|permit)$/);
  const mw = url.pathname.match(/^\/api\/workflows\/([^/]+)$/);
  const mv = url.pathname.match(/^\/visuals\/([0-9a-f]{16})$/);
  const md = url.pathname.match(/^\/docs\/([0-9a-f]{16})$/);
  const mt = url.pathname.match(/^\/(api\/)?templates\/([0-9a-f]{16})$/), tpl = mt && templates.find((x) => x.id === mt[2]);
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return fs.createReadStream(path.join(WEB, 'index.html')).on('error', () => res.end()).pipe(res);
    }
    if (req.method === 'GET' && /^\/(js|css)\//.test(url.pathname)) return serveStatic(url.pathname, res);
    if (req.method === 'GET' && mi) {
      const file = path.join(IMG_DIR, mi[1]);
      if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': imgType(mi[1]), 'cache-control': 'max-age=31536000, immutable' });
      return fs.createReadStream(file).pipe(res);
    }
    if (req.method === 'GET' && mv) {
      const v = visuals.find((x) => x.id === mv[1]);
      if (!v || !fs.existsSync(v.file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
      return res.end(visualPage(v));
    }
    if (req.method === 'GET' && mt && !mt[1]) {
      if (!tpl || !fs.existsSync(tpl.file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
      return res.end(visualPage(tpl));
    }
    if (req.method === 'POST' && url.pathname === '/api/templates') return json(res, 200, saveTemplate(await body(req)));
    if (mt && mt[1] && (req.method === 'POST' || req.method === 'DELETE')) {
      if (!tpl) return json(res, 404, { error: 'That template is gone' });
      return json(res, 200, req.method === 'DELETE' ? deleteTemplate(tpl) : editTemplate(tpl, await body(req)));
    }
    if (req.method === 'GET' && md) {
      const d = docs.find((x) => x.id === md[1]);
      if (!d || !fs.existsSync(d.file)) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; img-src * data:" });
      return res.end(docPage(d));
    }
    if (req.method === 'GET' && url.pathname === '/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/git/log') return json(res, 200, await gitLog(gitTop(url.searchParams.get('repo')), Math.min(5000, +url.searchParams.get('n') || 300)));
    if (req.method === 'GET' && url.pathname === '/api/git/commit') return json(res, 200, await gitCommit(gitTop(url.searchParams.get('repo')), sha(url.searchParams.get('h'))));
    if (req.method === 'GET' && url.pathname === '/api/git/diff') return json(res, 200, { text: await gitDiff(gitTop(url.searchParams.get('repo')), sha(url.searchParams.get('h')), String(url.searchParams.get('path') || '')) });
    if (req.method === 'GET' && url.pathname === '/files/diff') return await fileDiff(res, url.searchParams.get('repo'), String(url.searchParams.get('path') || ''), url.searchParams.get('view') || 'split', url.searchParams.get('ctx') || '');
    if (req.method === 'GET' && url.pathname === '/files/view') return fileView(res, url.searchParams.get('root'), String(url.searchParams.get('path') || ''));
    if (req.method === 'GET' && url.pathname === '/api/fs/list') return json(res, 200, { entries: listDir(url.searchParams.get('wf'), url.searchParams.get('root'), String(url.searchParams.get('path') || '')) });
    if (req.method === 'GET' && url.pathname === '/api/fs/find') return json(res, 200, { roots: await findFiles(url.searchParams.get('wf')) });
    if (req.method === 'GET' && url.pathname === '/api/tasks') return json(res, 200, { roots: listTasks(url.searchParams.get('wf')) });
    // JSON only: a page on another site can't send that without asking first, so it can't start or stop a task.
    if (req.method === 'POST' && url.pathname.startsWith('/api/tasks/') && !/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Send JSON' });
    if (req.method === 'POST' && url.pathname === '/api/tasks/run') {
      const b = await body(req);
      findTask(b.wf, b.root, b.label);
      runTask(b.wf, b.root, b.label).catch(() => {});
      return json(res, 200, runPub(runs[`${b.root}\n${b.label}`]));
    }
    if (req.method === 'POST' && url.pathname === '/api/tasks/save') { const b = await body(req); saveTasks(b.wf, b.root, b); return json(res, 200, { roots: listTasks(b.wf) }); }
    if (req.method === 'POST' && url.pathname === '/api/tasks/stop') { const b = await body(req); stopTask(`${b.root}\n${b.label}`); return json(res, 200, { ok: true }); }
    if (req.method === 'GET' && url.pathname === '/api/state') return json(res, 200, { agents: Object.values(agents), links, workflows: Object.values(workflows) });
    // Used by mcp-relay.js for list_agents: agents we own that can receive messages (stopped ones resume when messaged).
    if (req.method === 'GET' && url.pathname === '/api/agents') {
      const self = agents[url.searchParams.get('self')];
      return json(res, 200, owned().filter((a) => !self || a.wf === self.wf).map((a) => ({ name: a.id, title: a.title, status: a.status, parent: a.parent })));
    }
    if (req.method === 'POST' && url.pathname === '/api/agents') {
      const b = await body(req);
      if (!String(b.task || '').trim()) return json(res, 400, { error: 'Write a task first' });
      return json(res, 200, { id: createTop({ task: String(b.task).trim(), model: b.model, wf: b.wf, images: b.images, tpls: b.templates }).id });
    }
    if (req.method === 'POST' && /^\/api\/edit(or)?$/.test(url.pathname) && !/^application\/json/.test(req.headers['content-type'] || '')) return json(res, 415, { error: 'Send JSON' });
    if (req.method === 'POST' && url.pathname === '/api/edit') return json(res, 200, await openInEditor((await body(req)).file));
    if (req.method === 'POST' && url.pathname === '/api/editor') { setEditor((await body(req)).editor); return json(res, 200, { editor }); }
    if (req.method === 'POST' && url.pathname === '/api/pick-folders') return json(res, 200, { dirs: await pickFolders() });
    if (req.method === 'POST' && url.pathname === '/api/workflows') { const b = await body(req); return json(res, 200, newWorkflow(b.name, b.dirs, b.hue)); }
    if (req.method === 'DELETE' && mw) {
      const w = workflows[decodeURIComponent(mw[1])];
      if (!w) return json(res, 404, { error: 'No such workflow' });
      return json(res, 200, deleteWorkflow(w));
    }
    // Edit: any of name, dirs, hue, openChats (the page's open chat columns), phase (the phase it shows).
    if (req.method === 'POST' && mw) {
      const w = workflows[decodeURIComponent(mw[1])], b = await body(req), name = String(b.name || '').trim();
      if (!w) return json(res, 404, { error: 'No such workflow' });
      if ('name' in b && !name) return json(res, 400, { error: 'Write a name first' });
      const dirs = 'dirs' in b ? cleanDirs(b.dirs) : w.dirs;
      if (name) w.name = clip(name, 60);
      w.dirs = dirs;
      if (Array.isArray(b.openChats)) w.openChats = b.openChats.filter((id) => agents[id] && agents[id].wf === w.id).slice(0, 3);
      if (Number.isInteger(b.phase) && b.phase >= 0) w.phase = b.phase;
      if (okHue(b.hue)) w.hue = b.hue;
      emit({ t: 'workflows', workflows: Object.values(workflows) });
      save(w.id);
      return json(res, 200, w);
    }
    if (req.method === 'POST' && url.pathname === '/api/relay') return json(res, 200, relay(await body(req)));
    if (req.method === 'POST' && m) {
      const a = agents[decodeURIComponent(m[1])];
      if (!a) return json(res, 404, { error: 'No such agent' });
      const b = await body(req);
      if (m[2] === 'stop') { stopAgent(a); return json(res, 200, { ok: true }); }
      if (m[2] === 'interrupt') { interruptAgent(a); return json(res, 200, { ok: true }); }
      if (m[2] === 'permit') { permit(a, String(b.rid), !!b.allow, !!b.always); return json(res, 200, { ok: true }); }
      if (m[2] === 'rename') {
        const title = String(b.title || '').trim();
        if (!title) return json(res, 400, { error: 'Write a name first' });
        a.title = clip(title, 80); touch(a); save(a.wf);
        return json(res, 200, { ok: true });
      }
      if (a.kind === 'builtin') return json(res, 400, { error: `Started by ${a.owner}; message it through its parent` });
      if (m[2] === 'send') {
        const text = String(b.text || '').trim(), imgs = saveImages(b.images), t = useTemplates(b.templates, a.wf);
        if (!text && !imgs.length) return json(res, 400, { error: 'Write a message or attach an image first' });
        return json(res, 200, deliver(a, t.text + text, { k: 'user', from: 'you', ...(imgs.length && { imgs }), ...(t.tpls.length && { shown: text, tpls: t.tpls }) }));
      }
      if (!String(b.text || b.task || '').trim()) return json(res, 400, { error: 'Write a message first' });
      if (m[2] === 'sub') return json(res, 200, { id: createFork(a, { task: String(b.task).trim(), model: b.model }).id });
      if (m[2] === 'connect') return json(res, 200, connect(a, b));
    }
    res.writeHead(404); res.end();
  } catch (e) {
    json(res, e.code && e.code >= 400 && e.code < 600 ? e.code : 400, { error: e.message });
  }
});

// ---------- restore ----------
// Workflows and agents come back from their files, stopped; each agent's chat is rebuilt by running its log through the
// same handlers with replaying on. Built-in sub-agents are rebuilt from their parent's log.
const readJSON = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
function restore() {
  const dropped = new Set();
  const idx = readJSON(path.join(HOME, 'index.json')) || {};
  wfSeq = idx.wfSeq || 0; seq = idx.agentSeq || 0;
  for (const f of fs.readdirSync(WF_DIR).filter((x) => x.endsWith('.json'))) {
    const w = readJSON(path.join(WF_DIR, f));
    if (!w || !w.id) { console.error(`Skipping unreadable ${f}`); continue; }
    const { agents: list = [], links: ls = [], pending = [], ...meta } = w;
    workflows[w.id] = { phase: 0, openChats: [], ...meta };
    for (const r of list) agents[r.id] = { ...r, status: r.kind === 'builtin' ? 'working' : 'stopped', activity: 'Stopped', items: [] };
    for (const l of ls) if (!links.some((x) => x.from === l.from && x.to === l.to)) links.push(l);
    for (const q of pending) (waiting[q.agent] ||= []).push({ text: q.text, item: q.item });
  }
  // Keep the counters ahead of every id on disk, in case index.json is older than a workflow file.
  for (const id of Object.keys(workflows)) wfSeq = Math.max(wfSeq, +(id.match(/^wf-(\d+)$/) || [0, 0])[1]);
  for (const id of Object.keys(agents)) seq = Math.max(seq, +(id.match(/^agent-(\d+)$/) || [0, 0])[1]);
  // Workflows saved before colors existed get one now, oldest first.
  for (const w of Object.values(workflows).sort((a, b) => a.created - b.created)) if (!Number.isFinite(w.hue)) { w.hue = pickHue(); save(w.id); }
  replaying = true;
  const claimed = new Set();
  for (const a of owned().sort((x, y) => x.created - y.created)) {
    const p = { replay: true, busy: false, bg: [], queue: [], tools: {}, subs: {}, lastResult: null };
    let lines;
    try { lines = fs.readFileSync(logPath(a.id), 'utf8').split('\n').filter(Boolean); }
    catch { a.noHistory = true; addItem(a, { k: 'note', text: 'History not found' }); continue; }
    for (const line of lines) onLine(a, p, line);
    asksEnd(a, p); // a prompt its process can no longer get an answer to
    for (const id of Object.values(p.subs)) claimed.add(id);
    clock = null;
  }
  // A built-in sub-agent its parent's log no longer produces (a Bash command saved as one by an older server) is dropped.
  for (const a of Object.values(agents)) {
    if (a.kind !== 'builtin' || claimed.has(a.id) || !agents[a.owner] || agents[a.owner].noHistory) continue;
    delete agents[a.id];
    const w = workflows[a.wf];
    if (w) { w.openChats = w.openChats.filter((id) => id !== a.id); dropped.add(a.wf); }
  }
  for (const a of Object.values(agents)) {
    if (a.kind !== 'builtin') { a.status = 'stopped'; a.activity = a.noHistory ? 'History not found' : 'Stopped · a message resumes it'; }
    else if (a.status === 'working') { a.status = 'stopped'; a.activity = 'Stopped with its parent'; }
  }
  for (const [id, list] of Object.entries(waiting)) {
    if (!agents[id]) { delete waiting[id]; continue; }
    for (const q of list) q.i = addItem(agents[id], { ...q.item, text: q.text, queued: true });
  }
  replaying = false;
  for (const wf of dropped) save(wf);
}

fs.mkdirSync(WF_DIR, { recursive: true });
fs.mkdirSync(LOG_DIR, { recursive: true });
fs.mkdirSync(IMG_DIR, { recursive: true });
restore();
if (!Object.keys(workflows).length) newWorkflow('First workflow');
pollFiles();
fetchCommands();
setInterval(pollFiles, 2000).unref();
server.listen(PORT, '127.0.0.1', () => console.log(`Lookout POC on http://localhost:${PORT} (default cwd for claude: ${REPO}, store: ${HOME})`));
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 20000).unref();

// Shutdown saves first, then stops the children and waits briefly so their exits are logged as stopped by the server.
function shutdown() {
  if (closing) return process.exit(0); // a second Ctrl+C does not wait
  closing = true;
  flush();
  for (const p of Object.values(procs)) { p.stopped = 'server'; p.child.kill('SIGTERM'); }
  stopTasks();
  const t0 = Date.now();
  (function wait() {
    if (Object.keys(procs).length && Date.now() - t0 < 3000) return setTimeout(wait, 50);
    flush();
    process.exit(0);
  })();
}
process.on('exit', () => { for (const p of Object.values(procs)) p.child.kill('SIGTERM'); stopTasks(); });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
