// The CLI's slash commands, kept for the composer's autocomplete.
import { CMD_FILE, HOME, SETTINGS } from './config.js';
import { emit } from './http/sse.js';
import { writeAtomic } from './store/persist.js';
import { prefs, setPref } from './store/state.js';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { body, json, jsonOnly } from './http/util.js';

export function setCommands(cmds) {
  const next = cmds.filter((c) => !c.name.startsWith('_')).map(({ name, description, argumentHint }) => ({ name, description, argumentHint }));
  if (JSON.stringify(next) !== JSON.stringify(prefs.commands)) { setPref('commands', next); writeAtomic(CMD_FILE, prefs.commands); emit({ t: 'commands', commands: prefs.commands }); }
}

// The models this login can use, as the CLI lists them for /model (aliases first, then full ids).
export function setModels(list) {
  const next = list.map(({ value, displayName, description, supportedEffortLevels }) => ({ value, name: displayName, description, efforts: supportedEffortLevels || [] }));
  if (JSON.stringify(next) !== JSON.stringify(prefs.models)) { setPref('models', next); emit({ t: 'models', models: next }); }
}

export function setEditor(cmd) {
  setPref('editor', String(cmd || '').trim() || 'neovide {file}');
  let o = {}; try { o = JSON.parse(fs.readFileSync(SETTINGS, 'utf8')); } catch {}
  fs.mkdirSync(HOME, { recursive: true }); fs.writeFileSync(SETTINGS, JSON.stringify({ ...o, editor: prefs.editor }, null, 2));
  emit({ t: 'editor', editor: prefs.editor });
}
// Words of a command line: quotes group, no shell. The program is looked up on PATH and then Homebrew's folders (a GUI-started server may lack them).
export const words = (c) => [...c.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
export function openInEditor(file) {
  // Any existing local file, as the preview shows any (the owner's call).
  const f = path.resolve(String(file || '')), ok = path.isAbsolute(String(file || '')) && (() => { try { return fs.statSync(f).isFile(); } catch { return false; } })();
  if (!ok) throw Object.assign(new Error('No such file'), { code: 404 });
  let [bin, ...args] = words(prefs.editor);
  args = args.some((a) => a.includes('{file}')) ? args.map((a) => a.split('{file}').join(f)) : [...args, f];
  if (!bin.includes('/')) bin = [...(process.env.PATH || '').split(path.delimiter), '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean).map((d) => path.join(d, bin)).find((x) => { try { fs.accessSync(x, fs.constants.X_OK); return true; } catch { return false; } }) || bin;
  return new Promise((ok, no) => {
    const c = spawn(bin, args, { cwd: path.dirname(f), detached: true, stdio: 'ignore' });
    c.once('error', (e) => no(new Error(e.code === 'ENOENT' ? `${words(prefs.editor)[0]} not found; change the editor` : e.message)));
    c.once('spawn', () => { c.unref(); ok({ ok: true }); });
  });
}

export const routes = [
  ['POST', /^\/api\/edit(or)?$/, jsonOnly],
  ['POST', '/api/edit', async ({ req, res }) => json(res, 200, await openInEditor((await body(req)).file))],
  ['POST', '/api/editor', async ({ req, res }) => { setEditor((await body(req)).editor); return json(res, 200, { editor: prefs.editor }); }],
];
