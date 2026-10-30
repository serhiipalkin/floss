// Where agents work: every folder an agent's tool calls point at (file_path / notebook_path / path, a Bash `cd X`, `git -C X`,
// `git worktree add … X`) and its process's cwd (init, every turn), each with the time it was last seen. Kept in memory only;
// a restart rebuilds it by replaying the logs through the same handlers.
import os from 'node:os';
import path from 'node:path';
import { REPO } from '../config.js';
import { flags } from '../store/state.js';

export const places = {}; // agent id -> { folder: time }
export function place(a, p) {
  if (!a || !p || typeof p !== 'string') return;
  const f = path.resolve(a.cwd || REPO, p.replace(/^~(?=$|\/)/, os.homedir()));
  (places[a.id] ||= {})[f] = flags.clock ?? Date.now();
}
export const unq = (t) => t.replace(/^(["'])(.*)\1$/, '$2');
export function toolPlaces(a, input) {
  for (const k of ['file_path', 'notebook_path', 'path']) place(a, input[k]);
  const c = typeof input.command === 'string' ? input.command : '', arg = `("[^"]+"|'[^']+'|[^\\s;&|)]+)`;
  for (const m of c.matchAll(new RegExp(`(?:^|[\\s;&|(])cd\\s+${arg}`, 'g'))) place(a, unq(m[1]));
  for (const m of c.matchAll(new RegExp(`\\bgit\\s+-C\\s+${arg}`, 'g'))) place(a, unq(m[1]));
  for (const m of c.matchAll(/\bgit\s+worktree\s+add\s+([^;&|\n]+)/g)) {
    const t = m[1].trim().split(/\s+/); // the path is the first word that is not an option (-b/-B/--reason take a value)
    for (let i = 0; i < t.length; i++) { if (/^(-b|-B|--reason)$/.test(t[i])) i++; else if (!t[i].startsWith('-')) { place(a, unq(t[i])); break; } }
  }
}
