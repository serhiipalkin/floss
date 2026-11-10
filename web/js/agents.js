import { S, inWf } from './state.js';

export const A = (id) => S.agents[id];
export const owned = (a) => a && a.kind !== 'builtin';
export const running = (a) => owned(a) && a.pid;
export const byAge = (x, y) => x.created - y.created;
export const roots = () => Object.values(S.agents).filter((a) => a.kind === 'top' && inWf(a)).sort(byAge);
export const kidsOf = (id) => Object.values(S.agents).filter((a) => a.parent === id && a.kind !== 'top').sort(byAge);
export const STATUS = { working: 'Working', waiting: 'Waiting for a message', done: 'Done', error: 'Error', stopped: 'Stopped' };
export const fst = (a) => `<span class="fst ${a.status}" title="${STATUS[a.status] || a.status}" role="img" aria-label="${STATUS[a.status] || a.status}"></span>`;
export const kindLabel = (a) => a.kind === 'top' ? 'Agent you started' : a.kind === 'fork' ? `Forked sub-agent of ${a.parent}` : `Built-in ${a.subtype || ''} sub-agent of ${a.parent.includes('~') ? 'a sub-agent' : a.parent}`;
export const rootOf = (a) => { while (a && a.kind !== 'top' && A(a.parent)) a = A(a.parent); return a; };
// Related chats: shown = the open chats in column order, so badges can name a chat's column.
export const shown = [];
export const famOf = (a) => { const i = roots().indexOf(rootOf(a)); return i < 0 ? 0 : i % 4 + 1; };
export const nb = (id, cls) => { const k = shown.indexOf(id) + 1; return k && shown.length > 1 ? `<span class="nb${cls ? ' ' + cls : ''}" title="Chat ${k}">${k}</span>` : ''; };
export const nameOf = (a) => a.kind === 'builtin' ? (a.subtype || 'Sub-agent') : a.id;
export const usageText = (a) => { const u = a.usage; if (!u) return '';
  if (a.kind === 'builtin') return `${u.total_tokens} tokens · ${u.tool_uses} tool use${u.tool_uses === 1 ? '' : 's'} · ${(u.duration_ms / 1000).toFixed(1)}s`;
  return `$${(u.cost ?? 0).toFixed(4)} list price · turns ${u.turns} · in ${u.in} / out ${u.out} / cache read ${u.cacheRead} / write ${u.cacheWrite}`; };
// A main agent's family: its sub-agents and forks, plus agents connected to them by send_to. Its time is the latest message or tool call
// (not notes like "Stopped with the server") in any of them.
export const lastAt = (a) => { for (let i = (a.items || []).length - 1; i >= 0; i--) { const it = a.items[i]; if (it && it.at && it.k !== 'note') return it.at; } return a.created || 0; };
export function famAt(root) {
  const fam = new Set(Object.values(S.agents).filter((a) => rootOf(a) === root).map((a) => a.id));
  for (const l of S.links) { if (fam.has(l.from)) fam.add(l.to); else if (fam.has(l.to)) fam.add(l.from); }
  return Math.max(...[...fam].map((id) => A(id) ? lastAt(A(id)) : 0));
}
