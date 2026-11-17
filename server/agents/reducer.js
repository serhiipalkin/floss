// One log line -> chat state. The same code runs live (stdout) and on restore (log replay); what it may set off
// (delivering a forked result, starting the next queued message, saving slash commands, noting folders) comes from p.fx.
import fs from 'node:fs';
import { clip, toolLabel } from './labels.js';
import { askAdd, askEnd, asksEnd } from './permissions.js';
import { logPath } from '../config.js';
import { emit } from '../http/sse.js';
import { addItem, newAgent, touch, updItem } from '../store/items.js';
import { save } from '../store/persist.js';
import { agents, flags, limits, setFlag } from '../store/state.js';

// GitLab merge request and GitHub pull request links, as `glab mr create` and `gh pr create` print them: the merge requests block lists these.
const MR = /https?:\/\/[^\s"'<>()]+?\/(?:-\/merge_requests|pull)\/\d+/g;

// Floss's own lines in an agent's log: process start and end, stderr, and every message written to stdin with how the
// chat shows it. Live they are logged and applied; on restart the same onPoc applies them again, so the chat comes back the same.
// The turn under way, for the chat's live line: when it started. (No token count: without partial messages the CLI's
// assistant events carry a placeholder output_tokens, a few tokens where the turn's result says hundreds.)
const turnStart = (a) => { a.turn ||= { at: flags.clock ?? Date.now() }; };
const turnEnd = (a) => { delete a.turn; };
function idle(a, p) { p.busy = false; turnEnd(a); p.fx.onIdle(a, p); }
export function pocLine(a, p, ev) {
  fs.appendFileSync(logPath(a.id), JSON.stringify(ev) + '\n');
  onPoc(a, p, ev);
}
export function onPoc(a, p, ev) {
  if (ev.subtype === 'spawn') {
    asksEnd(a, p); // left open by a server that stopped without logging the exit
    Object.assign(p, { busy: false, bg: [], tools: {}, lastResult: null, early: [] }); a.bg = []; a.waitBg = false;
    const resumed = ev.resume && !ev.fork;
    if (resumed) addItem(a, { k: 'note', text: 'Resumed its saved session' });
    turnEnd(a); turnStart(a);
    a.status = 'working'; a.activity = resumed ? 'Resuming' : 'Starting'; touch(a);
  } else if (ev.subtype === 'stdin') {
    addItem(a, { ...ev.item, text: ev.text });
    p.busy = true; a.waitBg = false; turnStart(a);
    a.status = 'working'; a.activity = 'Thinking'; touch(a);
  } else if (ev.subtype === 'early') {
    // Sent now, mid-turn (delivery.sendNow): shown as sent until the CLI's echo says it was read.
    (p.early ||= []).push({ text: ev.text, item: ev.item, i: addItem(a, { ...ev.item, text: ev.text, early: true }) });
  } else if (ev.subtype === 'stoptask') {
    (p.stopping ||= new Set()).add(ev.task);
  } else if (ev.subtype === 'interrupt') {
    p.interrupted = true;
    a.activity = 'Stopping the turn'; touch(a);
  } else if (ev.subtype === 'stderr') {
    addItem(a, { k: 'note', text: 'stderr: ' + clip(ev.line, 300) });
  } else if (ev.subtype === 'permit') {
    askEnd(a, p, ev.rid, ev.state, ev.answers);
  } else if (ev.subtype === 'exit') {
    asksEnd(a, p);
    for (const e of p.early || []) { Object.assign(a.items[e.i], { early: false, dropped: true }); updItem(a, e.i); }
    p.early = [];
    a.status = ev.by ? 'stopped' : ev.code === 0 ? 'done' : 'error';
    a.activity = ev.by === 'server' ? 'Stopped with the server' : ev.by ? 'Stopped' : `Process ended (${ev.code ?? ev.signal})`;
    p.busy = false; p.bg = []; a.bg = []; a.waitBg = false; turnEnd(a);
    for (const id of Object.values(p.subs)) if (agents[id] && agents[id].status === 'working') { agents[id].status = 'done'; agents[id].activity = 'Parent process ended'; turnEnd(agents[id]); touch(agents[id]); }
    addItem(a, { k: 'note', text: a.activity });
    touch(a);
  }
}
// One log line, live from stdout or replayed from the file.
export function onLine(a, p, line) {
  let ev;
  try { ev = JSON.parse(line); } catch { return addItem(a, { k: 'note', text: 'Unparsed: ' + clip(line, 200) }); }
  if (p.replay) setFlag('clock', Date.parse(ev.timestamp) || ev.at || flags.clock); // assistant/user events carry a timestamp, poc lines `at`
  try { if (ev.type === 'poc') onPoc(a, p, ev); else onEvent(a, p, ev); } catch (e) { console.error(a.id, 'event handler failed:', e); }
}
export function builtinFor(a, p, toolUseId, parentId, input = {}) {
  if (p.subs[toolUseId]) return agents[p.subs[toolUseId]];
  const id = `${a.id}~${toolUseId.slice(-6)}`;
  p.subs[toolUseId] = id;
  if (agents[id]) { turnStart(agents[id]); return agents[id]; } // restored from its workflow file; replaying the parent's log fills its chat
  return newAgent({ turn: { at: flags.clock ?? Date.now() }, id, kind: 'builtin', wf: a.wf, owner: a.id, parent: parentId, toolUseId, title: input.description || 'Sub-agent', subtype: input.subagent_type, prompt: input.prompt, model: input.model || a.model });
}
// Usage only grows within a window, so the later window, then the higher use, is the newer reading. Logs replay in any order.
function onLimits(info) {
  let changed = false;
  for (const [k, w] of Object.entries((info && info.unifiedWindows) || {})) {
    const cur = limits[k];
    if (!w || typeof w.utilization !== 'number' || (cur && (w.resetsAt < cur.resetsAt || (w.resetsAt === cur.resetsAt && w.utilization <= cur.used)))) continue;
    limits[k] = { used: w.utilization, resetsAt: w.resetsAt };
    changed = true;
  }
  if (changed) emit({ t: 'limits', limits });
}
export function onEvent(a, p, ev) {
  const cmds = ev.type === 'control_response' && ev.response && ev.response.response && ev.response.response.commands;
  // The permission mode the CLI is in: initialize's answer has it before any turn; init and status report it after.
  const mode = cmds ? ev.response.response.current_permission_mode : ev.type === 'system' && ev.permissionMode;
  if (mode && mode !== a.mode) { a.mode = mode; touch(a); }
  if (cmds) { if (!flags.replaying) p.fx.setCommands(cmds); return; }
  if (ev.type === 'control_request' && ev.request && ev.request.subtype === 'can_use_tool') return askAdd(a, p, ev.request_id, ev.request);
  if (ev.type === 'control_cancel_request') return askEnd(a, p, ev.request_id, 'withdrawn');
  if (ev.type === 'conversation_reset') {
    // /clear: the CLI starts a new conversation (the next init brings its session id), so the chat starts over too.
    // Messages still queued for a later turn stay.
    a.items = p.queue.map((q, n) => { const it = a.items[q.i]; q.i = n; return it; });
    p.tools = {};
    return emit({ t: 'items', id: a.id, items: a.items });
  }
  if (ev.type === 'rate_limit_event') return onLimits(ev.rate_limit_info);
  if (ev.type === 'system') {
    if (ev.subtype === 'init') {
      // Emitted again every turn; a fork learns its new session id here. An agent saved without a cwd was started in the Floss
      // repo whatever its workflow, so that cwd says nothing about where it works.
      a.waitBg = false; // a turn is under way
      if (a.cwd) p.fx.place(a, ev.cwd);
      if (a.sessionId !== ev.session_id || !a.cliModel) { a.sessionId = ev.session_id; a.cliModel = ev.model; a.auth = ev.apiKeySource; touch(a); save(a.wf); }
    } else if (ev.subtype === 'session_title_changed' && ev.title && !flags.replaying) {
      // /rename in the chat renames its chat too, as in the VS Code extension. Not on replay: a later rename in Floss stays.
      a.title = clip(String(ev.title).trim(), 80); touch(a); save(a.wf);
    } else if (ev.subtype === 'background_tasks_changed') {
      // On the agent for the page (not saved): what each is, and since when, as Claude Code's footer shows them.
      p.bg = ev.tasks || [];
      const was = new Map((a.bg || []).map((t) => [t.id, t])), now = new Set(p.bg.map((t) => t.task_id)), gone = [...was.keys()].filter((id) => !now.has(id));
      a.bg = p.bg.map((t) => ({ id: t.task_id, type: t.task_type, desc: t.description, at: (was.get(t.task_id) || {}).at || Date.now() })); touch(a);
      // Stopped by you: the CLI ends the task and starts no turn, so with nothing else left after the turn's result the agent is idle.
      // (One that ends by itself makes the CLI start a turn, whose result settles the agent.)
      const mine = gone.filter((id) => p.stopping && p.stopping.delete(id));
      for (const id of mine) addItem(a, { k: 'note', text: `Background task stopped by you: ${was.get(id).desc}` });
      if (mine.length && mine.length === gone.length && !p.bg.length && a.waitBg) { a.waitBg = false; idle(a, p); }
    } else if (ev.subtype === 'task_started' && ev.tool_use_id && ev.task_type === 'local_agent') {
      // Bash commands report task events too (task_type local_bash); they are tool calls, not sub-agents.
      const s = builtinFor(a, p, ev.tool_use_id, a.id, { description: ev.description, subagent_type: ev.subagent_type, prompt: ev.prompt });
      s.background = !!ev.is_backgrounded; s.depth = ev.spawn_depth; touch(s);
    } else if (ev.subtype === 'task_progress' && p.subs[ev.tool_use_id]) {
      const s = agents[p.subs[ev.tool_use_id]]; s.activity = ev.description; if (ev.usage) s.usage = ev.usage; touch(s);
    } else if (ev.subtype === 'task_notification' && p.subs[ev.tool_use_id]) {
      const s = agents[p.subs[ev.tool_use_id]];
      s.status = ev.status === 'completed' ? 'done' : 'error'; turnEnd(s);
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
        p.fx.toolPlaces(who, b.input || {});
        p.tools[b.id] = { id: who.id, i };
        who.activity = toolLabel(b.name, b.input); touch(who);
      }
    }
    return;
  }
  if (ev.type === 'user' && ev.isReplay) {
    // The CLI's echo of a stdin message as it reads it. A message sent now moves here, where the agent read it; a turn
    // that ended before it was read is followed by one for it, so the agent is busy again.
    const c = ev.message.content, text = Array.isArray(c) ? c.filter((b) => b.type === 'text').map((b) => b.text).join('') : c, e = p.early && p.early[0];
    if (!e || text !== e.text) return;
    p.early.shift();
    a.items[e.i].early = false; a.items[e.i].moved = true; updItem(a, e.i);
    addItem(a, { ...e.item, text: e.text, sentNow: true });
    p.busy = true; turnStart(a); a.status = 'working'; a.activity = 'Thinking'; touch(a);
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
        const out = String((Array.isArray(c) ? c.filter((x) => x.type === 'text').map((x) => x.text).join('\n') : c) ?? '');
        it.out = clip(out, 300);
        const mrs = [...new Set(out.match(MR) || [])]; // read before the clip: a new MR's link often comes after the push's remote lines
        if (mrs.length) it.mrs = mrs;
        updItem(agents[t.id], t.i);
      } else if (p.subs[b.tool_use_id] && b.is_error) {
        const s = agents[p.subs[b.tool_use_id]]; s.status = 'error'; s.activity = 'Failed'; turnEnd(s); touch(s);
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
    // With background sub-agents still running, the CLI starts another turn when they finish. Meanwhile it takes a message
    // at once, in a turn of its own beside them, as Claude Code does (verified): the next queued one goes now (a.waitBg).
    // A message sent now and not read yet gets a turn of its own next.
    if (p.early && p.early.length) { a.activity = 'Reading your message'; touch(a); }
    else if (p.bg.length === 0) idle(a, p);
    else { a.waitBg = true; a.activity = `Waiting for ${p.bg.length} background task${p.bg.length > 1 ? 's' : ''}: ${p.bg.map((t) => t.description).join(', ')}`; touch(a); p.fx.next(a, p); }
  }
}
