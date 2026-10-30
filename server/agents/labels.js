// How tools and permission requests read in the chat. The scanners read file paths back out of labels with labelPath.
import { MCP_PREFIX, REPO } from '../config.js';

export const clip = (s, n = 400) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n) + '…' : s; };
export const rel = (s) => String(s ?? '').split(REPO + '/').join('');
export function toolLabel(name, input = {}) {
  if (name.startsWith(MCP_PREFIX)) return `${name.slice(MCP_PREFIX.length)}${input.agent ? ' → ' + input.agent : ''}${input.text ? ': ' + clip(input.text, 120) : ''}`;
  const v = input.file_path || input.pattern || input.path || input.description || '';
  return `${name} ${rel(v)}${name === 'Grep' && input.path && v !== input.path ? ' in ' + rel(input.path) : ''}`;
}
// Permission prompts: the CLI asks before a tool call your settings don't allow, and the turn waits for the answer.
// The chat shows each one (k 'ask') until it is answered; p.asks: request id -> { i (its chat item), input, sugg }.
// state: 'open', then 'allowed', 'always' (allowed, with the CLI's suggested rule saved), 'denied', 'withdrawn' or 'ended'.
// The path a Write, Edit or MultiEdit item's label holds (as rel() gave it): what the visuals, docs and changes scanners read.
export const labelPath = (it) => it.text.slice(it.name.length + 1);
export function askWhat(r) {
  const x = r.input || {};
  return clip(String(x.command || x.file_path || x.notebook_path || x.path || x.url || x.pattern || x.query || JSON.stringify(x)), 600);
}
