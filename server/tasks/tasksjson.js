// tasks.json handling with no I/O: JSONC parsing, ${...} variables, labels, shell quoting, locating a task's text.
import os from 'node:os';
import path from 'node:path';

export function jsonc(s) {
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
export function taskVars(v, root) {
  return String(v).replace(/\$\{(workspaceFolder|workspaceRoot|workspaceFolderBasename|userHome|pathSeparator|env:([^}]+))\}/g, (m, k, env) =>
    env ? process.env[env] || '' : k === 'workspaceFolderBasename' ? path.basename(root) : k === 'userHome' ? os.homedir() : k === 'pathSeparator' ? path.sep : root);
}
export const taskLabel = (t) => String(t.label || (t.type === 'npm' ? `npm: ${t.script}` : t.command || '')).trim();
export const argOf = (a) => (a && typeof a === 'object' ? a.value : a);
export const shq = (a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : `'${a.replace(/'/g, `'\\''`)}'`);
// `osascript` arguments that run a task in a new Ghostty window (a real terminal, for TUIs and prompts): in its folder, with its env,
// through the login shell; the window stays after the command ends so its last output can be read. Ghostty's AppleScript adds one window
// to the running app; `open -na Ghostty --args -e` started a new app each time, which sometimes opened a second tab with a plain shell.
const GHOSTTY = `on run argv
  tell application "Ghostty"
    set cfg to new surface configuration
    set initial working directory of cfg to item 1 of argv
    set command of cfg to item 2 of argv
    set wait after command of cfg to true
    if (count of argv) > 2 then set environment variables of cfg to items 3 thru -1 of argv
    new window with configuration cfg
    activate
  end tell
end run`;
export const ghosttyArgv = (t, shell) => [...GHOSTTY.split('\n').flatMap((l) => ['-e', l]), t.cwd, `${shq(shell)} -lc ${shq(t.cmd)}`,
  ...Object.entries(t.env || {}).map(([k, v]) => `${k}=${v}`)];
// Where the top-level "tasks" array is in the file's text: [start, end), skipping strings and comments.
export function tasksSpan(s) {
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
