// All shared server state. Collections are mutated in place; flags, seqs, scan and prefs hold the values that change.
import fs from 'node:fs';
import { REPO, CMD_FILE, SETTINGS } from '../config.js';

// ---------- state ----------
export const agents = {};   // id -> public agent record (sent to the page)
export const procs = {};    // id -> private process state for agents we own
export const links = [];    // { from, to, n } agent-to-agent messages sent with send_to
// A workflow contains its agents, their chats and the phase views; agents only see and message agents in their own workflow.
export const workflows = {}; // id -> { id, name, dirs, created, phase, openChats, hue }; hue colors its top bar
// A workflow's folders: its dirs, else (none given) the Floss repo. Its agents start in the first and get the rest as --add-dir,
// and its Files, Tasks and @ menu show only these, so one workflow never sees another's (or the Floss repo's) folders.
export const wfFolders = (w) => (w.dirs && w.dirs.length ? w.dirs : [REPO]);
// A project holds folders and a saved layout; every workflow belongs to one (workflow.project).
export const projects = {}; // id -> { id, name, dirs, layout, created }
export const waiting = {};   // id -> [{ text, item, i }] messages for an agent that is not running, written when it resumes
export const prefs = { commands: [], models: [], editor: 'neovide {file}' };
// Plan usage from the CLI's rate_limit_event: window ('five_hour', 'seven_day') -> { used: 0..1, resetsAt: epoch seconds }.
export const limits = {};
export const seqs = { wf: 0, agent: 0, proj: 0 }; // id counters: wf-N, agent-N, proj-N
// replaying: rebuilding chats from the logs: no patches, no saves, nothing written to a process.
// clock: while replaying, the time of the log line being read; live items use the wall clock. closing: shutting down, nothing new is spawned.
export const flags = { replaying: false, clock: null, closing: false };
// ---------- visuals and docs ----------
// A visual is a page an agent wrote for the brainstorming visual companion: <root>/.superpowers/brainstorm/<session>/content/*.html,
// where root is the repo or one of a workflow's extra folders. The companion's idle screens (waiting, ready) are skipped.
// Agents write them at any time, so the folders are polled and the page gets the list when it changes.
export const scan = { visuals: [], docs: [], repos: [], changes: [], templates: [], notes: [] };
export const owned = () => Object.values(agents).filter((a) => a.kind !== 'builtin');
// Read once at start: the editor command and the last slash-command list (see settings.json and commands.json).
export function loadPrefs() {
  try { prefs.editor = JSON.parse(fs.readFileSync(SETTINGS, 'utf8')).editor || prefs.editor; } catch {}
  try { prefs.commands = JSON.parse(fs.readFileSync(CMD_FILE, 'utf8')); } catch {}
}
// Where files are looked for and shown relative to: every workflow's folders.
export const roots = () => [...new Set(Object.values(workflows).flatMap(wfFolders))];
// The only ways other modules change shared state.
export const nextSeq = (k) => ++seqs[k]; // 'wf', 'agent' or 'proj': the next id number
export const setScan = (k, v) => (scan[k] = v);
export const setPref = (k, v) => (prefs[k] = v);
export const setFlag = (k, v) => (flags[k] = v);
